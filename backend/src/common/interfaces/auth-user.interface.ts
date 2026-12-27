export interface AuthUser {
  id: string;
  email: string;
  role: 'client' | 'courier' | 'admin';
}
