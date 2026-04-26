import { render, screen } from '@testing-library/react';
import StatsCard from '../../components/StatsCard';

describe('StatsCard', () => {
  it('renders label, value, and icon', () => {
    render(<StatsCard label="Total Users" value={42} icon="👥" />);
    expect(screen.getByText('Total Users')).toBeInTheDocument();
    expect(screen.getByText('42')).toBeInTheDocument();
    expect(screen.getByText('👥')).toBeInTheDocument();
  });

  it('renders sub text when provided', () => {
    render(<StatsCard label="Revenue" value="₦100,000" icon="💰" sub="This month" />);
    expect(screen.getByText('This month')).toBeInTheDocument();
  });

  it('does not render sub text when omitted', () => {
    render(<StatsCard label="Txns" value={10} icon="📊" />);
    expect(screen.queryByText('This month')).not.toBeInTheDocument();
  });

  it('applies highlight styling when highlight=true', () => {
    const { container } = render(
      <StatsCard label="Active" value={5} icon="✅" highlight />,
    );
    expect(container.firstChild).toHaveClass('border-brand-200');
  });

  it('does not apply highlight styling by default', () => {
    const { container } = render(<StatsCard label="Normal" value={5} icon="📋" />);
    expect(container.firstChild).not.toHaveClass('border-brand-200');
  });

  it('accepts string value', () => {
    render(<StatsCard label="Volume" value="₦1,000,000.00" icon="💵" />);
    expect(screen.getByText('₦1,000,000.00')).toBeInTheDocument();
  });
});
