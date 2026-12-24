import {
  DndContext,
  closestCenter,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  sortableKeyboardCoordinates,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical } from "lucide-react";
function Item({
  id,
  label,
  children,
}: {
  id: string;
  label: string;
  children: React.ReactNode;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });
  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        zIndex: isDragging ? 5 : undefined,
      }}
      className="sortable"
    >
      <button
        className="grip"
        {...attributes}
        {...listeners}
        aria-label={label}
      >
        <GripVertical size={17} />
      </button>
      {children}
    </div>
  );
}
export function Sort({
  ids,
  label,
  move,
  children,
  cls = "pages",
}: {
  ids: string[];
  label: string;
  move: (from: number, to: number) => void;
  children: (i: number) => React.ReactNode;
  cls?: string;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );
  return (
    <DndContext
      id={ids[0] || "sort"}
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={({ active, over }) => {
        if (over && over.id !== active.id)
          move(ids.indexOf(String(active.id)), ids.indexOf(String(over.id)));
      }}
    >
      <SortableContext items={ids}>
        <div className={cls}>
          {ids.map((id, i) => (
            <Item id={id} key={id} label={label + " " + (i + 1)}>
              {children(i)}
            </Item>
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}
