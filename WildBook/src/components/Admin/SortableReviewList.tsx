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

type Props = {
  reviews: AdminReview[];
  /** Freeze dragging/arrows (e.g. while the order is being saved). */
  disabled: boolean;
  /** Remove is paused while there are unsaved order changes. */
  removeDisabled: boolean;
  onChange: (next: AdminReview[]) => void;
  onRemove: (id: number) => void;
};

// Buttons inside a draggable card must not start a drag (mouse, touch or keyboard).
const stop = (e: { stopPropagation: () => void }) => e.stopPropagation();
const noDrag = { onMouseDown: stop, onTouchStart: stop, onKeyDown: stop };

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function ReviewBody({ review }: { review: AdminReview }) {
  return (
    <div className="admin-review-content">
      <p className="admin-review-quote">“{review.quote}”</p>
      <span className="admin-review-meta">
        <strong>{review.name}</strong>{review.role ? ` · ${review.role}` : ''} · {'★'.repeat(review.rating)}
      </span>
    </div>
  );
}

function SortableReview({
  review, index, total, disabled, removeDisabled, justDropped, onMove, onRemove,
}: {
  review: AdminReview;
  index: number;
  total: number;
  disabled: boolean;
  removeDisabled: boolean;
  justDropped: boolean;
  onMove: (from: number, to: number) => void;
  onRemove: (id: number) => void;
}) {
  const reduce = prefersReducedMotion();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: review.id,
    disabled,
    transition: reduce ? null : { duration: 220, easing: 'cubic-bezier(0.25, 1, 0.5, 1)' },
  });

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={[
        'admin-review-item',
        'admin-review-item--sortable',
        isDragging ? 'is-placeholder' : '',
        justDropped ? 'is-dropped' : '',
      ].join(' ')}
      {...attributes}
      {...listeners}
      aria-roledescription="sortable review"
      aria-label={`Review ${index + 1} of ${total} by ${review.name}. Press space to pick up and move.`}
    >
      <div className="admin-review-order">
        <span className="admin-review-grip" aria-hidden="true">⠿</span>
        <span className="admin-review-pos">#{index + 1}</span>
        <button type="button" className="admin-order-btn" title="Move to top" aria-label="Move to top"
          disabled={index === 0 || disabled} onClick={() => onMove(index, 0)} {...noDrag}>⤒</button>
        <button type="button" className="admin-order-btn" title="Move up" aria-label="Move up"
          disabled={index === 0 || disabled} onClick={() => onMove(index, index - 1)} {...noDrag}>↑</button>
        <button type="button" className="admin-order-btn" title="Move down" aria-label="Move down"
          disabled={index === total - 1 || disabled} onClick={() => onMove(index, index + 1)} {...noDrag}>↓</button>
      </div>
      <ReviewBody review={review} />
      <button className="btn-link-danger" onClick={() => onRemove(review.id)} disabled={removeDisabled}
        title={removeDisabled ? 'Save or cancel the new order first' : undefined} {...noDrag}>Remove</button>
    </div>
  );
}

/**
 * Admin review list with drag-and-drop ordering (grab a card and move it),
 * plus the ⤒ ↑ ↓ buttons. Mouse: drag after a small move. Touch: press and
 * hold, then drag. Keyboard: focus a card, Space to pick up, arrows, Space to drop.
 */
export default function SortableReviewList({ reviews, disabled, removeDisabled, onChange, onRemove }: Props) {
  const [activeId, setActiveId] = useState<number | null>(null);
  const [droppedId, setDroppedId] = useState<number | null>(null);
  const dropTimer = useRef<number | undefined>(undefined);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // Press-and-hold on phones so normal scrolling still works.
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const ids = useMemo(() => reviews.map(r => r.id), [reviews]);
  const activeReview = activeId === null ? null : reviews.find(r => r.id === activeId) ?? null;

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

  useEffect(() => () => {
    window.clearTimeout(dropTimer.current);
    document.body.classList.remove('admin-is-dragging');
  }, []);

  const move = (from: number, to: number) => {
    if (to < 0 || to >= reviews.length || from === to) return;
    onChange(arrayMove(reviews, from, to));
    flashDropped(reviews[from].id);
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
              disabled={disabled}
              removeDisabled={removeDisabled}
              justDropped={droppedId === r.id}
              onMove={move}
              onRemove={onRemove}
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
