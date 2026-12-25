'use server';

export async function verifyRolePin(role: 'hod' | 'sug', pin: string): Promise<boolean> {
  const clean = pin.trim();
  const masterPin = process.env.ADMIN_ACCESS_PIN || '224678';
  if (clean === masterPin) return true;

  if (role === 'hod') {
    const hodPin = process.env.HOD_ACCESS_PIN || '334455';
    return clean === hodPin;
  }
  if (role === 'sug') {
    const sugPin = process.env.SUG_ACCESS_PIN || '556677';
    return clean === sugPin;
  }
  return false;
}
