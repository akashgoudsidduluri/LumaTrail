import { CUSTOM_INSTRUCTIONS_MAX } from './types';

export interface Profile {
  name: string;
  instructions: string;
  savedAt: number;
}
export const EMPTY_PROFILES: Profile[] = [];
export function saveProfile(old: Profile[], name: string, instructions: string, now: number): Profile[] {
  const label = name.trim();
  if (!label || label.length > 48 || !instructions.trim() || instructions.length > CUSTOM_INSTRUCTIONS_MAX)
    throw Error('Use a name and non-empty instructions within the limit.');
  if (old.some(p => p.name.toLowerCase() === label.toLowerCase()))
    throw Error('Use another name or remove the earlier profile first.');
  if (old.length >= 20) throw Error('Remove a profile before adding another.');
  return [{ name: label, instructions, savedAt: now }, ...old];
}
