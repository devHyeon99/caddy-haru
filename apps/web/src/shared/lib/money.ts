// 금액 입력·표시 — ui-design §1.2, NFR-005 (금액은 원 단위 정수)

const wonFormatter = new Intl.NumberFormat('ko-KR');

/** `150000` → `150,000` (단위 글자 없음) */
export function formatAmount(value: number): string {
  return wonFormatter.format(value);
}

/** `150000` → `150,000원` */
export function formatWon(value: number): string {
  return `${formatAmount(value)}원`;
}

/** 금액 입력값이 가질 수 있는 최대 자릿수 — 범위 밖 값은 검증 문구로 알리고, 아주 긴 입력만 막는다 */
export const AMOUNT_INPUT_MAX_DIGITS = 9;

/**
 * 금액 입력란에 친 글자 → 숫자만 남긴 문자열 (앞자리 0 제거, 최대 9자리)
 * 숫자 외 문자는 무시한다(ui-design §1.2). 빈 문자열은 "입력 안 함".
 */
export function normalizeAmountInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
  return digits.slice(0, AMOUNT_INPUT_MAX_DIGITS);
}

/** 숫자 문자열 → 화면 표시(천 단위 쉼표). 빈 문자열은 그대로 */
export function displayAmountInput(digits: string): string {
  return digits === '' ? '' : formatAmount(Number(digits));
}
