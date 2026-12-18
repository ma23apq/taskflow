import { describe, expect, it, vi } from 'vitest';
import { createEvent, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Column from '../components/Column';
import { tasks } from '../test/fixtures';

const column = { _id: 'c1', title: 'To Do' };
const setup = () => {
  const props = { onDrop: vi.fn(), onDragStart: vi.fn(), onOpenTask: vi.fn(), onAddTask: vi.fn(), onRename: vi.fn(), onDelete: vi.fn() };
  render(<Column column={column} tasks={tasks.slice(0, 2)} {...props} />);
  return props;
};

describe('Column', () => {
  it('lists its tasks with a count', () => {
    setup();
    expect(screen.getByRole('heading', { name: 'To Do' })).toBeInTheDocument();
    expect(screen.getByText('2')).toHaveClass('count');
    expect(screen.getAllByRole('button', { name: /write docs|fix login bug/i })).toHaveLength(2);
  });

  it('renames on double-click + Enter', async () => {
    const { onRename } = setup();
    await userEvent.dblClick(screen.getByRole('heading', { name: 'To Do' }));
    const input = screen.getByDisplayValue('To Do');
    await userEvent.clear(input);
    await userEvent.type(input, '  Backlog {Enter}');
    expect(onRename).toHaveBeenCalledWith('c1', 'Backlog');
  });

  it('does not rename when the title is unchanged or blank', async () => {
    const { onRename } = setup();
    await userEvent.dblClick(screen.getByRole('heading', { name: 'To Do' }));
    await userEvent.type(screen.getByDisplayValue('To Do'), '{Enter}');

    await userEvent.dblClick(screen.getByRole('heading', { name: 'To Do' }));
    await userEvent.clear(screen.getByDisplayValue('To Do'));
    await userEvent.tab(); // blur saves
    expect(onRename).not.toHaveBeenCalled();
    expect(screen.getByRole('heading', { name: 'To Do' })).toBeInTheDocument();
  });

  it('adds and deletes via its buttons', async () => {
    const { onAddTask, onDelete } = setup();
    await userEvent.click(screen.getByRole('button', { name: '+ Add task' }));
    await userEvent.click(screen.getByTitle('Delete column'));
    expect(onAddTask).toHaveBeenCalledWith('c1');
    expect(onDelete).toHaveBeenCalledWith('c1');
  });

  // jsdom ignores clientY on drag events, so set it directly.
  const dragOver = (el, clientY) => {
    const event = createEvent.dragOver(el);
    Object.defineProperty(event, 'clientY', { value: clientY });
    fireEvent(el, event);
  };

  it('drops at the position under the cursor', () => {
    const { onDrop } = setup();
    // Lay the two cards out vertically: 0-50px and 60-110px.
    document.querySelectorAll('.task-card').forEach((card, i) => {
      card.getBoundingClientRect = () => ({ top: i * 60, height: 50 });
    });
    const body = document.querySelector('.column-body');

    dragOver(body, 70); // above the 2nd card's midpoint
    expect(body).toHaveClass('drag-over');
    expect(document.querySelectorAll('.drop-line')).toHaveLength(1);
    fireEvent.drop(body);
    expect(onDrop).toHaveBeenLastCalledWith('c1', 1);

    dragOver(body, 40); // bottom half of the 1st card -> goes after it
    fireEvent.drop(body);
    expect(onDrop).toHaveBeenLastCalledWith('c1', 1);

    dragOver(body, 10); // top half of the 1st card
    fireEvent.drop(body);
    expect(onDrop).toHaveBeenLastCalledWith('c1', 0);

    dragOver(body, 500); // below everything
    fireEvent.drop(body);
    expect(onDrop).toHaveBeenLastCalledWith('c1', 2);
    expect(body).not.toHaveClass('drag-over');
  });
});
