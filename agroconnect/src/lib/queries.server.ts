import 'server-only';
import { postSelect, type Post, type SB } from './queries';

export async function fetchOnePost(sb: SB, auth: boolean, id: string): Promise<Post | null> {
  const { data, error } = await sb.from('posts').select(postSelect(auth)).eq('id', id).order('position', { referencedTable: 'media' }).maybeSingle();
  if (error) throw error;
  return data as unknown as Post | null;
}
