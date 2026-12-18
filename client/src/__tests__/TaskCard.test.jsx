import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import TaskCard from '../components/TaskCard';

const base = { _id: 't1', title: 'Write docs', priority: 'high', labels: ['docs', 'api'], assignee: { _id: 'u1', name: 'ada' } };

describe('TaskCard', () => {
  it('shows title, priority, labels and assignee initial', () => {
    render(<TaskCard task={base} onOpen={() => {}} onDragStart={() => {}} />);
    expect(screen.getByText('Write docs')).toBeInTheDocument();
    expect(screen.getByText('high')).toHaveClass('pill', 'high');
    expect(screen.getByText('docs')).toBeInTheDocument();
    expect(screen.getByText('api')).toBeInTheDocument();
    expect(screen.getByTitle('ada')).toHaveTextContent('A');
  });

  it('highlights overdue tasks only', () => {
    const { rerender } = render(<TaskCard task={{ ...base, dueDate: '2000-01-01' }} onOpen={() => {}} onDragStart={() => {}} />);
    expect(screen.getByText(/📅/)).toHaveClass('overdue');

    const future = new Date(Date.now() + 7 * 864e5).toISOString();
    rerender(<TaskCard task={{ ...base, dueDate: future }} onOpen={() => {}} onDragStart={() => {}} />);
    expect(screen.getByText(/📅/)).not.toHaveClass('overdue');
  });

  it('opens on click and on Enter, and is draggable', async () => {
    const onOpen = vi.fn();
    render(<TaskCard task={base} onOpen={onOpen} onDragStart={() => {}} />);
    const card = screen.getByRole('button', { name: /write docs/i });
    expect(card).toHaveAttribute('draggable', 'true');

    await userEvent.click(card);
    card.focus();
    await userEvent.keyboard('{Enter}');
    expect(onOpen).toHaveBeenCalledTimes(2);
    expect(onOpen).toHaveBeenCalledWith(base);
  });

  it('shows a comment badge only when there are comments', () => {
    const { rerender } = render(<TaskCard task={base} onOpen={() => {}} onDragStart={() => {}} />);
    expect(screen.queryByText(/💬/)).not.toBeInTheDocument();
    rerender(<TaskCard task={{ ...base, commentCount: 3 }} onOpen={() => {}} onDragStart={() => {}} />);
    expect(screen.getByTitle('3 comments')).toHaveTextContent('💬 3');
  });
});
