import { z } from 'zod';
import { isValidBirthday } from './birthday';
import {
  FeeStatus,
  GuestFeeStatus,
  HeartTeam,
  PlayerPosition,
  UserRole,
} from './enums';
import { normalizeBrPhone } from './phone';

const phoneSchema = z
  .string()
  .min(10, 'Informe o telefone com DDD')
  .transform((value, ctx) => {
    try {
      return normalizeBrPhone(value);
    } catch (error) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          error instanceof Error
            ? error.message
            : 'Telefone inválido',
      });
      return z.NEVER;
    }
  });

const passwordSchema = z
  .string()
  .min(4, 'PIN/senha deve ter no mínimo 4 caracteres')
  .max(72, 'PIN/senha muito longo');

export const loginSchema = z.object({
  phone: phoneSchema,
  password: passwordSchema,
});

export type LoginInput = z.infer<typeof loginSchema>;

export const birthdaySchema = z
  .object({
    day: z.number({ error: 'Informe o dia e o mês do aniversário' }),
    month: z.number({ error: 'Informe o dia e o mês do aniversário' }),
  })
  .refine((value) => isValidBirthday(value.day, value.month), {
    message: 'Data de aniversário inválida',
  });

const optionalBirthdaySchema = birthdaySchema.nullable().optional();

export const createUserSchema = z.object({
  name: z.string().trim().min(2, 'Nome obrigatório').max(120),
  phone: phoneSchema,
  role: z.nativeEnum(UserRole),
  birthday: optionalBirthdaySchema,
});

export type CreateUserInput = z.infer<typeof createUserSchema>;

export const changePasswordSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: passwordSchema,
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: 'As senhas não conferem',
    path: ['confirmPassword'],
  });

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

export const updateOwnNameSchema = z.object({
  name: z.string().trim().min(2, 'Nome obrigatório').max(120),
});

export type UpdateOwnNameInput = z.infer<typeof updateOwnNameSchema>;

export const completeOnboardingSchema = z.object({
  name: z.string().trim().min(2, 'Nome obrigatório').max(120),
  nickname: z
    .string()
    .trim()
    .min(1, 'Apelido obrigatório')
    .max(40, 'Apelido deve ter no máximo 40 caracteres'),
  birthday: optionalBirthdaySchema,
  positions: z
    .array(z.nativeEnum(PlayerPosition))
    .max(3, 'No máximo 3 posições'),
  heartTeam: z.nativeEnum(HeartTeam, {
    error: 'Escolha o time do coração',
  }),
});

export type CompleteOnboardingInput = z.infer<typeof completeOnboardingSchema>;

export const resetPasswordSchema = z.object({
  password: passwordSchema,
});

export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

export const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  role: z.nativeEnum(UserRole).optional(),
  active: z.boolean().optional(),
});

export type UpdateUserInput = z.infer<typeof updateUserSchema>;

const shirtNumberSchema = z
  .number()
  .int('Número da camisa deve ser inteiro')
  .min(1, 'Número da camisa deve ser entre 1 e 99')
  .max(99, 'Número da camisa deve ser entre 1 e 99')
  .nullable()
  .optional();

export const updatePlayerProfileSchema = z.object({
  nickname: z
    .string()
    .trim()
    .max(40, 'Apelido deve ter no máximo 40 caracteres')
    .nullable()
    .optional(),
  birthday: optionalBirthdaySchema,
  shirtNumber: shirtNumberSchema,
  baviShirtNumber: shirtNumberSchema,
  positions: z
    .array(z.nativeEnum(PlayerPosition))
    .max(3, 'No máximo 3 posições')
    .optional(),
  heartTeam: z.nativeEnum(HeartTeam).nullable().optional(),
});

export type UpdatePlayerProfileInput = z.infer<typeof updatePlayerProfileSchema>;

export const upsertMembershipFeeSchema = z.object({
  userId: z.string().uuid(),
  year: z.number().int().min(2020).max(2100),
  month: z.number().int().min(1).max(12),
  status: z.nativeEnum(FeeStatus),
  amountCents: z.number().int().min(0).optional(),
  paidAt: z.string().min(1).optional(),
  notes: z.string().max(255).optional(),
});

export type UpsertMembershipFeeInput = z.infer<typeof upsertMembershipFeeSchema>;

export const updateFinanceSettingsSchema = z.object({
  memberFeeCents: z.number().int().min(0),
  guestFeeCents: z.number().int().min(0),
});

export type UpdateFinanceSettingsInput = z.infer<
  typeof updateFinanceSettingsSchema
>;

export const updateGuestFeeSchema = z.object({
  status: z.nativeEnum(GuestFeeStatus),
  amountCents: z.number().int().min(0).optional(),
  paidAt: z.string().min(1).optional(),
  notes: z.string().max(255).optional(),
});

export type UpdateGuestFeeInput = z.infer<typeof updateGuestFeeSchema>;
