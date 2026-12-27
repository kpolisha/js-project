export function getPrismaErrorCode(error: unknown): string | undefined {
  if (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof (error as { code?: unknown }).code === 'string'
  ) {
    return (error as { code: string }).code;
  }

  return undefined;
}

export function isPrismaError(error: unknown, code: string): boolean {
  return getPrismaErrorCode(error) === code;
}
