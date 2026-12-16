/** Makes the selected end date inclusive for the API's datetime filter. */
export function toInclusiveTaxLogDate(value: string | undefined): string | undefined {
  return value ? `${value}T23:59:59.999999` : undefined;
}
