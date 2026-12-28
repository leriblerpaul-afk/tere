/** Android : l'app est installée en entier, elle s'ouvre toujours sans réseau. */
export async function appHorsLigne(): Promise<{ pret: boolean; conseil: string | null }> {
  return { pret: true, conseil: null };
}
