/** Les proches passent par le navigateur : rien à charger dans l'app Android. */
export const chargerPhoto = async (_path: string, _url: string | null | undefined): Promise<string> => {
  throw new Error('web seulement');
};
export const souciDe = (_e: unknown): string => '';
export const oublierPhotos = async (_garder: string[]): Promise<void> => {};
export const visible = (_el: unknown, vu: () => void): (() => void) => {
  vu();
  return () => {};
};
