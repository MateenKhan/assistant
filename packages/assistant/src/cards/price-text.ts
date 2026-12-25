function format(amount: number, currency: string, locale: string | undefined): string {
  const whole = Number.isInteger(amount);
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    ...(whole ? { minimumFractionDigits: 0, maximumFractionDigits: 0 } : {}),
  }).format(amount);
}

export function priceText(amount: number, currency: string, locale?: string): string {
  try {
    return format(amount, currency, locale);
  } catch {
    return `${currency} ${amount}`;
  }
}

export function isLowered(price: { readonly amount: number; readonly was?: number }): price is { amount: number; was: number } {
  return price.was !== undefined && price.was > price.amount;
}
