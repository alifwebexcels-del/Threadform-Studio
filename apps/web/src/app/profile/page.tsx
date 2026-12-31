import type { Metadata } from 'next';
import { ProfileWorkspace } from '../../features/profiles/profile-workspace';
import './profile.css';

export const metadata: Metadata = { title: 'Profile & Brand Kits | Threadform Studio' };
export default function ProfilePage() { return <ProfileWorkspace/>; }
