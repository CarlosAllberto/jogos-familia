// tailwind-variants v4: twMergeConfig fica na entrada /config
import { createTV } from 'tailwind-variants/config';
export type { VariantProps, ClassValue } from 'tailwind-variants';

import { twMergeConfig } from '@/utils/cn';

export const tv = createTV({
  twMergeConfig,
});
