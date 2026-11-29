import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';
import { dismissToast } from '../shared/ui/toast';

afterEach(() => {
  cleanup();
  dismissToast();
});
