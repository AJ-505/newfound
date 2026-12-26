export const AD_EVERY = 3
export const AD_SECONDS = 5

export const shouldBreak = (starts: number, premium: boolean) =>
  !premium && starts > 0 && starts % AD_EVERY === 0
