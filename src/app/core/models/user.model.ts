export type UserRole = 'admin' | 'doctor';
export type UserGender = 'male' | 'female' | 'unspecified';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatarUrl?: string;
  specialty?: string;
  phone?: string;
  gender?: UserGender;
  /** Solo aplica cuando gender === 'unspecified' */
  useAlias?: boolean;
  alias?: string;
  createdAt: string;
}

/** Título profesional según género: Dr. / Dra. / alias personalizado / ninguno */
export function getUserTitle(user: Pick<User, 'gender' | 'useAlias' | 'alias'> | null | undefined): string {
  if (!user) return '';
  if (user.gender === 'male') return 'Dr.';
  if (user.gender === 'female') return 'Dra.';
  return user.useAlias ? (user.alias?.trim() || 'Dr(a).') : '';
}

/** Nombre con título antepuesto, p. ej. "Dra. Ana Gómez" */
export function getDisplayName(user: Pick<User, 'name' | 'gender' | 'useAlias' | 'alias'> | null | undefined): string {
  if (!user) return '';
  const title = getUserTitle(user);
  return title ? `${title} ${user.name}` : user.name;
}
