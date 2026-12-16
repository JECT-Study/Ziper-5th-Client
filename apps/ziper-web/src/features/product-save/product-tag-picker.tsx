import { useListTags } from '@ziper/api';
import { seasonTags, tagInputHint } from '@ziper/api/product-fields';
import { useState } from 'react';
import * as v from 'valibot';
import { Button, ChipFilter, Icon } from '../../components';
import { InlineEntry, useInlineEntryTrigger } from './inline-entry';
import { newTagSchema } from './product-schema';
import * as styles from './product-save.css';

type Props = {
  selected: string[];
  onChange: (tags: string[]) => void;
  draft: string | null;
  onDraftChange: (draft: string | null) => void;
  action: string;
};

export function ProductTagPicker({ selected, onChange, draft, onDraftChange, action }: Props) {
  const triggerRef = useInlineEntryTrigger(draft !== null);
  const { data, isError, isFetching, refetch } = useListTags();
  // 목록이 늦게 도착하거나 실패해도 기존 상품의 태그는 해제 후 다시 고를 수 있다.
  const [initial] = useState(selected);
  const [added, setAdded] = useState<string[]>([]);
  const saved = new Set([
    ...seasonTags,
    ...(data?.data.tags.map(({ title }) => title) ?? []),
    ...initial,
  ]);
  const options = [...saved, ...added.filter((tag) => !saved.has(tag))];
  const input = draft === null ? null : v.safeParse(newTagSchema(options), draft);

  function deselect(tag: string) {
    onChange(selected.filter((item) => item !== tag));
  }

  function add() {
    if (!input?.success) return;
    setAdded([...added, input.output]);
    onChange([...selected, input.output]);
    onDraftChange(null);
  }

  return (
    <>
      <div className={styles.tags}>
        {options.map((tag) => (
          <span className={styles.customTag} key={tag}>
            <ChipFilter
              selected={selected.includes(tag)}
              onClick={() =>
                selected.includes(tag) ? deselect(tag) : onChange([...selected, tag])
              }
            >
              {tag}
            </ChipFilter>
            {!saved.has(tag) && (
              <button
                type="button"
                className={styles.removeTag}
                aria-label={tag + ' 해시태그 삭제'}
                onClick={() => {
                  setAdded(added.filter((item) => item !== tag));
                  deselect(tag);
                }}
              >
                <Icon name="xmark-circle-fill" size={16} />
              </button>
            )}
          </span>
        ))}
        {draft === null && (
          <ChipFilter
            className={styles.addTag}
            ref={triggerRef}
            aria-pressed={undefined}
            onClick={() => onDraftChange('')}
          >
            +직접 추가
          </ChipFilter>
        )}
      </div>
      {draft !== null && (
        <InlineEntry
          label="새 해시태그"
          value={draft}
          helperText={tagInputHint}
          error={(!input?.success && input?.issues[0].message) || undefined}
          action={action}
          disabled={!input?.success}
          onChange={onDraftChange}
          onConfirm={add}
          onCancel={() => onDraftChange(null)}
        />
      )}
      {isError && (
        <Button
          type="button"
          variant="secondary"
          size="small"
          loading={isFetching}
          onClick={() => void refetch()}
        >
          해시태그 다시 불러오기
        </Button>
      )}
    </>
  );
}
