import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';

export const CreateTransactionSchema = z
  .object({
    idempotencyKey: z.string().uuid(),
    storeId: z.string().optional(),
    sellerId: z.string().uuid().optional(),
    customerId: z.string().uuid().optional(),
    type: z.enum(['SALE', 'RETURN', 'DEBT_PAYMENT']),
    paymentMethod: z.enum(['CASH', 'CARD', 'DEBT']).default('CASH'),
    amount: z.number().positive().optional(), // Manual amount for DEBT_PAYMENT
    note: z.string().optional(),
    promoCode: z.string().optional(),
    items: z
      .array(
        z.object({
          productId: z.string().uuid(),
          quantity: z.number().int().positive(),
        }),
      )
      .optional(),
  })
  .refine(
    (data) => {
      if (data.type === 'DEBT_PAYMENT') return !!data.amount;
      return data.items && data.items.length > 0;
    },
    {
      message: 'Маҳсулот ё маблағро ворид кунед',
      path: ['items'],
    },
  );

export class CreateTransactionDto extends createZodDto(
  CreateTransactionSchema,
) {}
