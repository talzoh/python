import 'server-only';
import { cookies } from 'next/headers';
import { translate, type Lang } from './i18n';

export async function getLang(): Promise<Lang> {
  return (await cookies()).get('langue')?.value === 'wo' ? 'wo' : 'fr';
}
export const getT = async () => translate(await getLang());
