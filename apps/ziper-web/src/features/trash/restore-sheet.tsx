import { useGetBoards, useGetRestoreBoards } from '@ziper/api';
import { ApiError } from '@ziper/api/http';
import type {
  BoardSummaryResponse,
  RestoreBoardItemResponse as RestoreBoard,
} from '@ziper/api/schemas';
import { useEffect, useRef, useState } from 'react';
import { BottomSheet, Button, Checkbox } from '../../components';
import { fallbackImages } from '../board/fallback-images';
import { useProductPhoto } from '../board/use-product-photo';
import * as styles from './trash.css';

type RestoreSheetProps = {
  cardId: number;
  restoring: boolean;
  onRestore: (boards: RestoreBoard[]) => void;
  /** 상품이 그 사이 영구 삭제됐거나 보관 기간이 지났을 때. */
  onMissing: () => void;
  onClose: () => void;
};

/** 복구할 보드를 1개 이상 고른다. 보드는 지금 가진 활성 보드만 나오고, 여기서 새로 만들 수는 없다. */
export function RestoreSheet({
  cardId,
  restoring,
  onRestore,
  onMissing,
  onClose,
}: RestoreSheetProps) {
  const [selected, setSelected] = useState<ReadonlySet<number>>(() => new Set());
  const boards = useGetRestoreBoards(cardId, {
    // 고르는 사이 보드가 바뀌었을 수 있어 열 때마다 새로 받는다.
    query: { select: ({ data }) => data.boards, staleTime: 0 },
  });
  const missing = boards.error instanceof ApiError && boards.error.status === 404;
  // onMissing 은 렌더마다 새로 만들어진다. 의존성에 넣으면 다시 렌더될 때 토스트가 또 뜬다.
  const onMissingRef = useRef(onMissing);
  onMissingRef.current = onMissing;
  useEffect(() => {
    if (missing) onMissingRef.current();
  }, [missing]);
  // 복구 보드 API 는 이름만 준다. 썸네일·상품 수는 보드 목록에서 같은 보드를 찾아 채운다.
  const summaries = useGetBoards({ query: { select: ({ data }) => data.boards } });
  const summaryOf = (boardId: number) => summaries.data?.find((board) => board.boardId === boardId);

  const list = boards.data;
  // 목록을 다시 받아 사라진 보드는 선택에서도 빠진다.
  const chosen = list?.filter((board) => selected.has(board.boardId)) ?? [];

  function toggle(boardId: number) {
    setSelected((previous) => {
      const next = new Set(previous);
      if (!next.delete(boardId)) next.add(boardId);
      return next;
    });
  }

  return (
    <BottomSheet
      open
      title="어느 보드로 복구할까요?"
      showClose={false}
      onClose={() => !restoring && onClose()}
      footer={
        <div className={styles.sheetFooter}>
          <Button
            disabled={chosen.length === 0}
            loading={restoring}
            onClick={() => onRestore(chosen)}
          >
            복구하기
          </Button>
        </div>
      }
    >
      {boards.isPending ? (
        <ul className={styles.boardList} aria-busy>
          {[0, 1, 2].map((key) => (
            <li key={key} className={styles.boardSkeletonRow} aria-hidden>
              <span className={styles.boardSkeletonThumb} />
              <span className={styles.boardSkeletonText}>
                <span className={styles.boardSkeletonName} />
                <span className={styles.boardSkeletonCount} />
              </span>
              <span className={styles.boardSkeletonCheck} />
            </li>
          ))}
        </ul>
      ) : boards.isError ? (
        <div className={styles.sheetStatus} role="alert">
          보드 목록을 불러오지 못했어요.
          <Button variant="secondary" size="small" onClick={() => void boards.refetch()}>
            다시 시도
          </Button>
        </div>
      ) : list && list.length === 0 ? (
        <p className={styles.sheetStatus}>복구할 수 있는 보드가 없어요.</p>
      ) : (
        <ul className={styles.boardList}>
          {list?.map((board) => {
            const summary = summaryOf(board.boardId);
            return (
              <li key={board.boardId}>
                <Checkbox
                  className={styles.boardOption}
                  checked={selected.has(board.boardId)}
                  disabled={restoring}
                  onChange={() => toggle(board.boardId)}
                >
                  <BoardThumb summary={summary} />
                  <span className={styles.boardText}>
                    <span className={styles.boardName}>{board.name}</span>
                    {summary && <span className={styles.boardCount}>{summary.productCount}개</span>}
                  </span>
                </Checkbox>
              </li>
            );
          })}
        </ul>
      )}
    </BottomSheet>
  );
}

function BoardThumb({ summary }: { summary?: BoardSummaryResponse }) {
  const preview = summary?.previewImages[0];
  const { photo, onPhotoError } = useProductPhoto({ imageUrl: preview?.imageUrl });
  const fallback = preview?.fallbackIcon ? fallbackImages[preview.fallbackIcon] : null;
  return (
    <span className={styles.boardThumb} aria-hidden>
      {photo ? (
        <img key={photo} className={styles.photo} src={photo} alt="" onError={onPhotoError} />
      ) : (
        fallback && <img className={styles.fallback} src={fallback} alt="" />
      )}
    </span>
  );
}
