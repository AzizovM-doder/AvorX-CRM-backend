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
    originalPaymentMethod: z.enum(['CASH', 'CARD', 'DEBT']).optional(), // For RETURNS - how original sale was paid
    amount: z.number().positive().optional(), // Manual amount for DEBT_PAYMENT
    note: z.string().optional(),
    promoCode: z.string().optional(),
    items: z
      .array(
        z.object({
          productId: z.string().uuid(),
          quantity: z.number().int().positive(),
          price: z.number().positive().optional(),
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
  )
  .refine(
    (data) => {
      if (data.type === 'DEBT_PAYMENT' || data.paymentMethod === 'DEBT') {
        return !!data.customerId;
      }
      return true;
    },
    {
      message: 'Барои амалиёти қарзӣ интихоби мизоҷ ҳатмист',
      path: ['customerId'],
    },
  )
  .refine(
    (data) => {
      if (data.type === 'SALE') return !!data.note && data.note.trim().length >= 1;
      return true;
    },
    {
      message: 'Барои фурӯш қайд (эзоҳ) ҳатмист',
      path: ['note'],
    },
  )
  .refine(
    (data) => {
      if (data.type === 'SALE') {
        return data.items?.every((item) => item.price !== undefined) ?? false;
      }
      return true;
    },
    {
      message: 'Барои фурӯш нарх ҳатмист',
      path: ['items'],
    },
  );

export class CreateTransactionDto extends createZodDto(
  CreateTransactionSchema,
) {}
