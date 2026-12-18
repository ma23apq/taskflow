import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import TaskModal from '../components/TaskModal';
import { me, teammate } from '../test/fixtures';

const setup = (task = { column: 'c1' }, props = {}) => {
  const handlers = { onSave: vi.fn().mockResolvedValue(), onDelete: vi.fn(), onClose: vi.fn(), ...props };
  render(<TaskModal task={task} members={[me, teammate]} {...handlers} />);
  return handlers;
};

describe('TaskModal', () => {
  it('creates a task with cleaned-up values', async () => {
    const { onSave } = setup();
    expect(screen.getByRole('heading', { name: 'New task' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();

    await userEvent.type(screen.getByLabelText('Title'), 'Ship v1');
    await userEvent.selectOptions(screen.getByLabelText('Priority'), 'high');
    await userEvent.selectOptions(screen.getByLabelText('Assignee'), 'Grace Hopper');
    await userEvent.type(screen.getByLabelText('Labels'), ' release, ,urgent ');
    await userEvent.click(screen.getByRole('button', { name: 'Create' }));

    expect(onSave).toHaveBeenCalledWith({
      title: 'Ship v1',
      description: '',
      priority: 'high',
      dueDate: null,
      assignee: 'u2',
      labels: ['release', 'urgent'],
    });
  });

  it('prefills an existing task and allows deleting it', async () => {
    const task = { _id: 't1', column: 'c1', title: 'Old', description: 'Desc', priority: 'low',
      dueDate: '2030-05-06T00:00:00.000Z', assignee: me, labels: ['a', 'b'] };
    const { onDelete } = setup(task);

    expect(screen.getByRole('heading', { name: 'Edit task' })).toBeInTheDocument();
    expect(screen.getByLabelText('Title')).toHaveValue('Old');
    expect(screen.getByLabelText('Description')).toHaveValue('Desc');
    expect(screen.getByLabelText('Priority')).toHaveValue('low');
    expect(screen.getByLabelText('Due date')).toHaveValue('2030-05-06');
    expect(screen.getByLabelText('Assignee')).toHaveValue('u1');
    expect(screen.getByLabelText('Labels')).toHaveValue('a, b');

    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(onDelete).toHaveBeenCalled();
  });

  it('shows the first validation message from the server', async () => {
    const err = Object.assign(new Error('Validation failed'), { details: [{ message: 'Title is too long' }] });
    setup({ column: 'c1' }, { onSave: vi.fn().mockRejectedValue(err) });
    await userEvent.type(screen.getByLabelText('Title'), 'x');
    await userEvent.click(screen.getByRole('button', { name: 'Create' }));
    expect(await screen.findByText('Title is too long')).toBeInTheDocument();
  });

  it('closes with Escape, Cancel or a backdrop click', async () => {
    const { onClose } = setup();
    await userEvent.keyboard('{Escape}');
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await userEvent.click(document.querySelector('.modal-backdrop'));
    expect(onClose).toHaveBeenCalledTimes(3);
  });
});
