import { AccountStatus, ColorMode, FxCurrency, OrderStatus, Role } from '../constants';

type ZodEnumFactory = {
  nativeEnum: (values: Record<string, string>) => unknown;
};

/** Supply Zod's `z` object to create the runtime schemas. */
export function createEnumSchemas<Z extends ZodEnumFactory>(z: Z) {
  type Schema = ReturnType<Z['nativeEnum']>;
  const createSchema = (values: Record<string, string>) => z.nativeEnum(values) as Schema;

  return {
    roleSchema: createSchema(Role),
    accountStatusSchema: createSchema(AccountStatus),
    colorModeSchema: createSchema(ColorMode),
    orderStatusSchema: createSchema(OrderStatus),
    fxCurrencySchema: createSchema(FxCurrency),
  };
}
