import { useEffect, useMemo, useRef, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  defaultDropAnimationSideEffects,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
  type DropAnimation,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { restrictToVerticalAxis, restrictToWindowEdges } from '@dnd-kit/modifiers';
import { CSS } from '@dnd-kit/utilities';

export type AdminReview = {
  id: number;
  quote: string;
  name: string;
  role?: string | null;
  rating: number;
};

export type ReviewEdit = Pick<AdminReview, 'name' | 'quote' | 'rating'> & { role: string };

type Props = {
  reviews: AdminReview[];
  /** Freeze dragging/arrows (e.g. while the order is being saved). */
  disabled: boolean;
  /** Remove is paused while there are unsaved order changes. */
  removeDisabled: boolean;
  onChange: (next: AdminReview[]) => void;
  onRemove: (id: number) => void;
  /** Saves an edit; resolves to an error message, or null on success. */
  onSave: (id: number, edit: ReviewEdit) => Promise<string | null>;
};

// Buttons/fields inside a draggable card must not start a drag (mouse, touch or keyboard).
const stop = (e: { stopPropagation: () => void }) => e.stopPropagation();
const noDrag = { onMouseDown: stop, onTouchStart: stop, onKeyDown: stop };

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const QUOTE_MAX = 5000;

function ReviewBody({ review, saved }: { review: AdminReview; saved?: boolean }) {
  return (
    <div className="admin-review-content">
      <p className="admin-review-quote">“{review.quote}”</p>
      <span className="admin-review-meta">
        <strong>{review.name}</strong>{review.role ? ` · ${review.role}` : ''} · {'★'.repeat(review.rating)}
        {saved && <span className="admin-review-saved" role="status">✓ Saved</span>}
      </span>
    </div>
  );
}

function ReviewEditForm({
  review, onCancel, onSave,
}: {
  review: AdminReview;
  onCancel: () => void;
  onSave: (edit: ReviewEdit) => Promise<string | null>;
}) {
  const [name, setName] = useState(review.name);
  const [role, setRole] = useState(review.role ?? '');
  const [quote, setQuote] = useState(review.quote);
  const [rating, setRating] = useState(review.rating);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);

  // Grow the text box with its content so long reviews are fully visible.
  const autosize = () => {
    const el = textRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + 2}px`;
  };

  useEffect(() => {
    const el = textRef.current;
    if (!el) return;
    autosize();
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  }, []);

  const changed =
    name.trim() !== review.name ||
    role.trim() !== (review.role ?? '') ||
    quote.trim() !== review.quote ||
    rating !== review.rating;

  const submit = async () => {
    if (!name.trim()) return setError("Name can't be empty.");
    if (!quote.trim()) return setError("Review text can't be empty.");
    if (!changed) return onCancel();
    setError(null);
    setSaving(true);
    const err = await onSave({ name: name.trim(), role: role.trim(), quote: quote.trim(), rating });
    setSaving(false);
    if (err) setError(err);
  };

  return (
    <form
      className="admin-card-form admin-review-edit"
      onSubmit={(e) => { e.preventDefault(); submit(); }}
      onMouseDown={stop}
      onTouchStart={stop}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Escape') { e.preventDefault(); onCancel(); }
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); submit(); }
      }}
    >
      <div className="form-grid">
        <div className="form-group">
          <label htmlFor={`edit-name-${review.id}`}>Name</label>
          <input id={`edit-name-${review.id}`} type="text" maxLength={255} value={name}
            onChange={(e) => setName(e.target.value)} disabled={saving} />
        </div>
        <div className="form-group">
          <label htmlFor={`edit-role-${review.id}`}>Role / Title (optional)</label>
          <input id={`edit-role-${review.id}`} type="text" maxLength={255} value={role}
            onChange={(e) => setRole(e.target.value)} disabled={saving} />
        </div>
      </div>

      <div className="form-group">
        <label>Rating</label>
        <div className="admin-edit-stars" role="radiogroup" aria-label="Rating">
          {[1, 2, 3, 4, 5].map((n) => (
            <button type="button" key={n} className={`admin-edit-star ${n <= rating ? 'is-filled' : ''}`}
              aria-label={`${n} star${n > 1 ? 's' : ''}`} aria-pressed={n === rating}
              onClick={() => setRating(n)} disabled={saving}>★</button>
          ))}
        </div>
      </div>

      <div className="form-group">
        <label htmlFor={`edit-quote-${review.id}`}>Review text</label>
        <textarea id={`edit-quote-${review.id}`} ref={textRef} rows={3} maxLength={QUOTE_MAX} value={quote}
          onChange={(e) => { setQuote(e.target.value); autosize(); }} disabled={saving} />
        <span className="admin-review-edit__count">{quote.length} / {QUOTE_MAX}</span>
      </div>

      {error && <p className="admin-review-edit__error" role="alert">{error}</p>}

      <div className="admin-review-edit__actions">
        <button type="submit" className="btn btn-primary" disabled={saving || !changed}>
          {saving ? 'Saving…' : 'Save Changes'}
        </button>
        <button type="button" className="btn-link-gold" onClick={onCancel} disabled={saving}>Cancel</button>
        <span className="admin-review-edit__tip">Esc to cancel · Ctrl + Enter to save</span>
      </div>
    </form>
  );
}

function SortableReview({
  review, index, total, dragLocked, removeDisabled, editing, editLocked, justDropped, justSaved,
  onMove, onRemove, onStartEdit, onCancelEdit, onSaveEdit,
}: {
  review: AdminReview;
  index: number;
  total: number;
  dragLocked: boolean;
  removeDisabled: boolean;
  editing: boolean;
  editLocked: boolean;
  justDropped: boolean;
  justSaved: boolean;
  onMove: (from: number, to: number) => void;
  onRemove: (id: number) => void;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onSaveEdit: (edit: ReviewEdit) => Promise<string | null>;
}) {
  const reduce = prefersReducedMotion();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: review.id,
    disabled: dragLocked,
    transition: reduce ? null : { duration: 220, easing: 'cubic-bezier(0.25, 1, 0.5, 1)' },
  });

  // While editing, the card is a plain form: no drag handlers or "button" role.
  const dragProps = editing
    ? {}
    : {
        ...attributes,
        ...listeners,
        'aria-roledescription': 'sortable review',
        'aria-label': `Review ${index + 1} of ${total} by ${review.name}. Press space to pick up and move.`,
      };

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={[
        'admin-review-item',
        'admin-review-item--sortable',
        isDragging ? 'is-placeholder' : '',
        editing ? 'is-editing' : '',
        justDropped || justSaved ? 'is-dropped' : '',
      ].join(' ')}
      {...dragProps}
    >
      <div className="admin-review-order">
        <span className="admin-review-grip" aria-hidden="true">⠿</span>
        <span className="admin-review-pos">#{index + 1}</span>
        <button type="button" className="admin-order-btn" title="Move to top" aria-label="Move to top"
          disabled={index === 0 || dragLocked} onClick={() => onMove(index, 0)} {...noDrag}>⤒</button>
        <button type="button" className="admin-order-btn" title="Move up" aria-label="Move up"
          disabled={index === 0 || dragLocked} onClick={() => onMove(index, index - 1)} {...noDrag}>↑</button>
        <button type="button" className="admin-order-btn" title="Move down" aria-label="Move down"
          disabled={index === total - 1 || dragLocked} onClick={() => onMove(index, index + 1)} {...noDrag}>↓</button>
      </div>

      {editing ? (
        <ReviewEditForm review={review} onCancel={onCancelEdit} onSave={onSaveEdit} />
      ) : (
        <>
          <ReviewBody review={review} saved={justSaved} />
          <div className="admin-review-actions">
            <button type="button" className="btn-link-gold" onClick={onStartEdit} disabled={editLocked}
              title={editLocked ? 'Finish the review you are editing first' : undefined} {...noDrag}>Edit</button>
            <button type="button" className="btn-link-danger" onClick={() => onRemove(review.id)}
              disabled={removeDisabled || editLocked}
              title={removeDisabled ? 'Save or cancel the new order first' : undefined} {...noDrag}>Remove</button>
          </div>
        </>
      )}
    </div>
  );
}

/**
 * Admin review list: drag-and-drop ordering (grab a card and move it), the
 * ⤒ ↑ ↓ buttons, and inline editing. Mouse: drag after a small move. Touch:
 * press and hold, then drag. Keyboard: focus a card, Space to pick up, arrows,
 * Space to drop. Dragging pauses while a review is being edited.
 */
export default function SortableReviewList({ reviews, disabled, removeDisabled, onChange, onRemove, onSave }: Props) {
  const [activeId, setActiveId] = useState<number | null>(null);
  const [droppedId, setDroppedId] = useState<number | null>(null);
  const [editingIdState, setEditingId] = useState<number | null>(null);
  const [savedId, setSavedId] = useState<number | null>(null);
  const dropTimer = useRef<number | undefined>(undefined);
  const savedTimer = useRef<number | undefined>(undefined);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // Press-and-hold on phones so normal scrolling still works.
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const ids = useMemo(() => reviews.map(r => r.id), [reviews]);
  // If the review being edited disappears (e.g. list reloaded), edit mode ends.
  const editingId = editingIdState !== null && ids.includes(editingIdState) ? editingIdState : null;
  const activeReview = activeId === null ? null : reviews.find(r => r.id === activeId) ?? null;
  const dragLocked = disabled || editingId !== null;

  const dropAnimation: DropAnimation | null = prefersReducedMotion()
    ? null
    : {
        duration: 240,
        easing: 'cubic-bezier(0.25, 1, 0.5, 1)',
        sideEffects: defaultDropAnimationSideEffects({ styles: { active: { opacity: '0.35' } } }),
      };

  const flashDropped = (id: number) => {
    window.clearTimeout(dropTimer.current);
    setDroppedId(id);
    dropTimer.current = window.setTimeout(() => setDroppedId(null), 900);
  };

  const flashSaved = (id: number) => {
    window.clearTimeout(savedTimer.current);
    setSavedId(id);
    savedTimer.current = window.setTimeout(() => setSavedId(null), 2200);
  };

  useEffect(() => () => {
    window.clearTimeout(dropTimer.current);
    window.clearTimeout(savedTimer.current);
    document.body.classList.remove('admin-is-dragging');
  }, []);

  const move = (from: number, to: number) => {
    if (to < 0 || to >= reviews.length || from === to) return;
    onChange(arrayMove(reviews, from, to));
    flashDropped(reviews[from].id);
  };

  const saveEdit = async (id: number, edit: ReviewEdit) => {
    const err = await onSave(id, edit);
    if (!err) {
      setEditingId(null);
      flashSaved(id);
    }
    return err;
  };

  const handleDragStart = ({ active }: DragStartEvent) => {
    setActiveId(Number(active.id));
    document.body.classList.add('admin-is-dragging');
  };

  const finishDrag = () => {
    setActiveId(null);
    document.body.classList.remove('admin-is-dragging');
  };

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    finishDrag();
    if (!over || active.id === over.id) return;
    const from = ids.indexOf(Number(active.id));
    const to = ids.indexOf(Number(over.id));
    if (from === -1 || to === -1) return;
    onChange(arrayMove(reviews, from, to));
    flashDropped(Number(active.id));
  };

  if (reviews.length === 0) return <div className="admin-review-list"><p>No reviews yet.</p></div>;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[restrictToVerticalAxis, restrictToWindowEdges]}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={finishDrag}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <div className="admin-review-list">
          {reviews.map((r, i) => (
            <SortableReview
              key={r.id}
              review={r}
              index={i}
              total={reviews.length}
              dragLocked={dragLocked}
              removeDisabled={removeDisabled}
              editing={editingId === r.id}
              editLocked={editingId !== null && editingId !== r.id}
              justDropped={droppedId === r.id}
              justSaved={savedId === r.id}
              onMove={move}
              onRemove={onRemove}
              onStartEdit={() => setEditingId(r.id)}
              onCancelEdit={() => setEditingId(null)}
              onSaveEdit={(edit) => saveEdit(r.id, edit)}
            />
          ))}
        </div>
      </SortableContext>

      {/* The "lifted" card that follows the cursor while dragging. */}
      <DragOverlay dropAnimation={dropAnimation}>
        {activeReview ? (
          <div className="admin-review-item admin-review-item--sortable is-lifted">
            <div className="admin-review-order">
              <span className="admin-review-grip" aria-hidden="true">⠿</span>
              <span className="admin-review-pos">#{ids.indexOf(activeReview.id) + 1}</span>
            </div>
            <ReviewBody review={activeReview} />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
