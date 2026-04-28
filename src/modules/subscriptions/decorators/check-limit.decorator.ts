import { SetMetadata } from '@nestjs/common';
import { LimitType } from '../constants/limits.constant';

export const LIMIT_KEY = 'limit_type';
export const CheckLimit = (limitType: LimitType) =>
  SetMetadata(LIMIT_KEY, limitType);
