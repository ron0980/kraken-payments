import { z } from 'zod';

const AccountInfo = z.object({
  routing_number: z.string().min(1),
  account_number: z.string().min(1),
});

export const TransactionSchema = z.object({
  id: z.string().min(1),
  to: AccountInfo,
  from: AccountInfo,
  amount: z.object({
    amount: z.number(),
    currency: z.string().min(1),
  }),
});

export type Transaction = z.infer<typeof TransactionSchema>;

export interface UserStats {
  name: string;
  count: number;
  sum: string;
}

export interface Statistics {
  users: UserStats[];
  unknown: {
    count: number;
    sum: string;
  };
  min: string;
  max: string;
}
