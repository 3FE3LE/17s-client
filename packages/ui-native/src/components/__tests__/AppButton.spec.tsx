import { describe, expect, it } from 'vitest';
import type { ReactElement } from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { AppButton } from '../AppButton';

/** React 19 commits the render only inside `act`. */
function render(element: ReactElement): string {
  let renderer: TestRenderer.ReactTestRenderer | undefined;
  void act(() => {
    renderer = TestRenderer.create(element);
  });
  return JSON.stringify(renderer?.toJSON());
}

describe('AppButton', () => {
  it('renders the label alone when there is no icon', () => {
    const output = render(<AppButton>Continuar</AppButton>);
    expect(output).toContain('Continuar');
    expect(output).not.toContain('provider-logo');
  });

  it('renders a decorative icon before the label, hidden from screen readers', () => {
    const output = render(
      <AppButton icon={<span data-testid="provider-logo" />}>Continuar con Google</AppButton>,
    );
    expect(output).toContain('provider-logo');
    expect(output.indexOf('provider-logo')).toBeLessThan(output.indexOf('Continuar con Google'));
    expect(output).toContain('"importantForAccessibility":"no-hide-descendants"');
  });
});
