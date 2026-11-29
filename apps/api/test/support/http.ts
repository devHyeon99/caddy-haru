import { RequestMethod } from '@nestjs/common';
import { DiscoveryService, MetadataScanner, ModulesContainer, Reflector } from '@nestjs/core';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants.js';
import request from 'supertest';
import { expect } from 'vitest';
import { IS_PUBLIC_KEY } from '../../src/common/decorators/public.decorator.js';
import { TEST_ENV, type TestApp } from './test-app.js';

// E2E 공통 도우미 (auth·golf-clubs 등)

/** ADR-0008 에러 형식 + X-Request-Id 일치 (T-E12) */
export function expectApiError(
  res: request.Response,
  code: string,
  fields?: { field: string; code: string }[],
): void {
  expect(res.headers['content-type']).toMatch(/^application\/json/);
  expect(res.headers['cache-control']).toBe('no-store');
  expect(res.body).toEqual({
    error: {
      code,
      message: expect.any(String),
      ...(fields
        ? { fields: fields.map((f) => ({ ...f, message: expect.any(String) as unknown })) }
        : {}),
      requestId: res.headers['x-request-id'],
    },
  });
  expect(res.body.error.requestId).toMatch(/^[0-9a-f-]{36}$/);
}

export function setCookies(res: request.Response): string[] {
  const value = res.headers['set-cookie'] as unknown;
  return Array.isArray(value) ? value : value ? [String(value)] : [];
}

export type HttpMethod = 'get' | 'post' | 'put' | 'patch' | 'delete';

/**
 * Nest에 등록된 모든 라우트와 @Public() 여부 (T-E08, 이후 T-E07 라우트 누락 감지에도 쓴다).
 * 컨트롤러 메타데이터를 직접 읽으므로 새 라우트를 만들면 자동으로 검사 대상이 된다.
 */
export function listRoutes(t: TestApp): { method: HttpMethod; path: string; isPublic: boolean }[] {
  const discovery = new DiscoveryService(t.app.get(ModulesContainer));
  const scanner = new MetadataScanner();
  const reflector = t.app.get(Reflector);
  const routes: { method: HttpMethod; path: string; isPublic: boolean }[] = [];
  for (const wrapper of discovery.getControllers()) {
    const instance = wrapper.instance as object | undefined;
    if (!instance || !wrapper.metatype) continue;
    const base = String(Reflect.getMetadata(PATH_METADATA, wrapper.metatype) ?? '');
    const proto = Object.getPrototypeOf(instance) as object;
    for (const name of scanner.getAllMethodNames(proto)) {
      const handler = (proto as Record<string, unknown>)[name] as object;
      const path = Reflect.getMetadata(PATH_METADATA, handler) as string | undefined;
      const method = Reflect.getMetadata(METHOD_METADATA, handler) as RequestMethod | undefined;
      if (path === undefined || method === undefined) continue;
      const isPublic =
        reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [handler as never, wrapper.metatype]) ??
        false;
      const full = `/api/${[base, path]
        .map((p) => p.replace(/^\/|\/$/g, ''))
        .filter(Boolean)
        .join('/')}`;
      routes.push({
        method: RequestMethod[method].toLowerCase() as HttpMethod,
        path: full,
        isPublic,
      });
    }
  }
  return routes;
}

/** Worker 프록시를 거친 요청처럼 비밀 헤더(+ 쓰기 요청은 Origin)를 붙이는 HTTP 도우미 */
export function apiClient(t: TestApp, cookie?: string) {
  const http = () => request(t.app.getHttpServer());
  const withAuth = (req: request.Test) => {
    req.set('X-Proxy-Secret', TEST_ENV.PROXY_SECRET);
    if (cookie) req.set('Cookie', cookie);
    return req;
  };
  const write = (req: request.Test) => withAuth(req).set('Origin', TEST_ENV.APP_ORIGIN);
  return {
    get: (path: string) => withAuth(http().get(path)),
    post: (path: string) => write(http().post(path)),
    patch: (path: string) => write(http().patch(path)),
    delete: (path: string) => write(http().delete(path)),
  };
}

/** 가짜 카카오로 B1 → B2를 거쳐 로그인한다. 세션 쿠키(`__Host-sid=…`)와 사용자 ID를 돌려준다 */
export async function loginAs(
  t: TestApp,
  kakaoUserId: string,
): Promise<{ cookie: string; userId: number }> {
  const api = apiClient(t);
  const code = `code-${kakaoUserId}`;
  t.kakao.users.set(code, kakaoUserId);
  const start = await api.get('/api/auth/kakao/login');
  const state = new URL(start.headers.location as string).searchParams.get('state')!;
  const res = await api
    .get(`/api/auth/kakao/callback?code=${code}&state=${encodeURIComponent(state)}`)
    .set('Cookie', `__Host-oauth_state=${encodeURIComponent(state)}`);
  expect(res.status).toBe(302);
  const sid = setCookies(res).find((c) => c.startsWith('__Host-sid='))!;
  const cookie = sid.split(';')[0]!;
  const me = await apiClient(t, cookie).get('/api/auth/me');
  return { cookie, userId: me.body.id as number };
}
