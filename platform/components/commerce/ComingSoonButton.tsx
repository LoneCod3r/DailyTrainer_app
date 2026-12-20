import { Button } from '@/components/ui';

// The purchase action while commerce is closed: a calm, clearly inactive
// button. Deliberately a plain disabled <button> with no handler, form or
// link — it cannot reach any checkout, subscription or payment route. When
// checkout opens, this is replaced by a real action behind
// `features.programCheckout`, not re-wired. `size` defaults to the Button
// default; compact cards pass "sm".
export function ComingSoonButton({
  label,
  describedBy,
  size,
}: {
  label: string;
  describedBy?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  return (
    <Button type="button" variant="secondary" size={size} disabled aria-describedby={describedBy} data-testid="coming-soon-cta">
      {label}
    </Button>
  );
}
