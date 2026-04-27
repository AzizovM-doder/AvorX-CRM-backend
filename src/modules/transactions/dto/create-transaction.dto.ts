import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';

export const CreateTransactionSchema = z.object({
  idempotencyKey: z.string().uuid(),
  storeId: z.string().uuid().optional(),
  sellerId: z.string().uuid().optional(),
  customerId: z.string().uuid().optional(),
  type: z.enum(['SALE', 'RETURN', 'DEBT_PAYMENT']),
  paymentMethod: z.enum(['CASH', 'CARD', 'DEBT']).default('CASH'),
  note: z.string().optional(),
  promoCode: z.string().optional(),
  items: z
    .array(
      z.object({
        productId: z.string().uuid(),
        quantity: z.number().int().positive(),
      }),
    )
    .min(1),
});

export class CreateTransactionDto extends createZodDto(
  CreateTransactionSchema,
) {}
