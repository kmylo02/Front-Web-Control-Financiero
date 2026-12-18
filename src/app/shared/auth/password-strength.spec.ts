import { passwordStrength, passwordTooLong } from './password-strength';

describe('passwordStrength', () => {
  it('vacía: sin barras y recuerda el mínimo', () => {
    expect(passwordStrength('')).toEqual({ level: 'empty', bars: 0, text: 'Mínimo 8 caracteres.' });
  });

  it('menos de 8 caracteres: roja y dice cuántos faltan', () => {
    const s = passwordStrength('abc');
    expect(s.level).toBe('weak');
    expect(s.text).toContain('faltan 5');
  });

  it('8+ de una sola clase: débil; con dos clases: ámbar; larga y variada: verde', () => {
    expect(passwordStrength('abcdefgh').level).toBe('weak');
    expect(passwordStrength('abcdefg1').level).toBe('fair');
    expect(passwordStrength('Abcdefghij12').level).toBe('strong');
  });

  it('el estado siempre trae texto (no solo color)', () => {
    for (const p of ['', 'a', 'abcdefgh', 'abcdefg1', 'Abcdefghij12!']) {
      expect(passwordStrength(p).text.length).toBeGreaterThan(0);
    }
  });

  it('passwordTooLong cuenta bytes: 37 tildes son 74 bytes', () => {
    expect(passwordTooLong('é'.repeat(36))).toBeFalse();
    expect(passwordTooLong('é'.repeat(37))).toBeTrue();
  });
});
