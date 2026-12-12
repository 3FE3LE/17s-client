// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { useTranslation } from '@17suit/i18n/react';
import { describe, expect, it } from 'vitest';

import { PayeeBlock } from './payee-block';

function Harness() {
  const { t } = useTranslation('play');
  return (
    <PayeeBlock
      payee={{ method: 'bre_b', key: '@canchala70', holderName: 'Cancha La 70 SAS' }}
      t={t}
    />
  );
}

describe('PayeeBlock', () => {
  it('shows key and holder, and tells the player to check the holder before paying', () => {
    render(<Harness />);
    expect(screen.getByText('Llave Bre-B')).toBeTruthy();
    expect(screen.getByText('@canchala70')).toBeTruthy();
    expect(screen.getByRole('note').textContent).toContain('Si no es Cancha La 70 SAS, no pagues');
  });
});
