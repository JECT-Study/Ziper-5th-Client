// Local HTTP fixture for the existing detail/board API and the deployed JEC-79 contract.
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';

const seedBoards = () => [
  { boardId: 1, name: '기본 보드' },
  { boardId: 2, name: '가을 코디' },
];
let boards = seedBoards();
const createdAt = '2026-11-22T00:00:00Z';
const autoToken = 'jec23-local-fixture';
const refreshCookie = 'jec23_refresh';
let requireLogin = false;
let session = null;
const sessionCookie = (token) =>
  `${refreshCookie}=${token ?? ''}; Path=/api/v1/auth; HttpOnly; SameSite=Lax${token ? '' : '; Max-Age=0'}`;
const retiredImageUrl = 'https://retired.example.invalid/product.png';
const rediscoveryInterval = 14 * 24 * 60 * 60 * 1_000;
const product = (cardId, productTitle, price, boardIds, status = 'PLANNED') => ({
  cardId,
  rediscoveryStage: 0,
  productTitle,
  price,
  boardLinks: new Map(boardIds.map((id) => [id, 0])),
  status,
  createdAt,
  updatedOrder: 0,
  nextRediscoveryAt: new Date(Date.now() - 1_000).toISOString(),
  productUrl: `https://example.com/products/${cardId}`,
  shop: '테스트몰',
  memo: '첫 저장 메모',
  imageUrl: null,
  imageFileId: null,
  imageFileUrl: null,
  imageStatus: 'NONE',
  fallbackIcon: 'TOP',
  link: { status: 'AVAILABLE' },
  tags: [{ tagId: 3, title: '가을', isDefault: true }],
});
const seed = () => [
  product(7, '오버핏 울 블렌드 니트 가디건', 39000, [1, 2]),
  product(8, '린넨 블라우스', 29000, [1, 2]),
  product(9, '플리츠 스커트', 19000, [1]),
  product(10, '구매한 셔츠', 45000, [], 'PURCHASED'),
  product(11, '구매한 바지', 50000, [], 'PURCHASED'),
];
// JEC-21: provisional rediscovery queue (JEC-80~82 contract), enabled with ?rediscovery=1.
const rediscoverySeed = () =>
  [
    ['오버핏 울 블렌드 니트 가디건', 39000, [1, 2], '무신사', '소개팅 때 입을 니트', '#cfd8c4', 0],
    ['셔링 롱 스커트', 27500, [1], '에이블리', null, '#e9d6cf', 0],
    [
      '캐시미어 머플러 차콜 그레이 롱 사이즈 겨울 한정 에디션',
      89000,
      [1, 2],
      '29CM',
      '선물용',
      null,
      1,
    ],
    ['와이드 데님 팬츠', 45900, [2], null, null, '#c9d3e6', 0],
    ['레더 미니 크로스백', 64000, [1], '지그재그', '세일하면 사기', null, 2],
  ].map(([title, price, boardIds, shop, memo, color, stage], i) => ({
    ...product(20 + i, title, price, boardIds),
    shop,
    memo,
    imageUrl: color && `/api/_jec23/images/${color.slice(1)}.svg`,
    imageStatus: color ? 'READY' : 'NONE',
    fallbackIcon: ['TOP', 'SKIRT', 'ACCESSORY', 'PANTS', 'ACCESSORY'][i],
    rediscoveryStage: stage,
  }));
let rediscoveryFailure = null;
let rediscoveryFailures = 0;
function failRediscovery(step) {
  if (rediscoveryFailure !== step || rediscoveryFailures <= 0) return false;
  rediscoveryFailures -= 1;
  return true;
}
const isRediscoverable = (card, at = Date.now()) =>
  card.status === 'PLANNED' &&
  card.link.status !== 'REMOVED' &&
  Date.parse(card.nextRediscoveryAt) <= at;
const rediscoveryDto = ({
  boardLinks,
  updatedOrder: _order,
  nextRediscoveryAt: _next,
  ...card
}) => ({
  ...card,
  savedBoardCount: boardLinks.size,
  daysElapsed: 14,
});
const imageSvg = (color) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800"><rect width="600" height="800" fill="#${color}"/></svg>`;
const seedTags = () =>
  ['봄', '여름', '가을', '겨울'].map((title, index) => ({
    tagId: index + 1,
    title,
    isDefault: true,
  }));
let userTags = seedTags();
function resolveTag(title) {
  const existing = userTags.find((tag) => tag.title === title);
  if (existing) return existing;
  const tag = { tagId: userTags.length + 1, title, isDefault: false };
  userTags.push(tag);
  return tag;
}
let cards = seed();
// 휴지통(JEC-83) 상품. 복구하면 cards 로 돌아간다.
const seedTrash = () => [
  { ...product(21, '오버핏 울 블렌드 니트 가디건', 39000, []), daysRemaining: 27 },
  { ...product(22, '와이드 데님 팬츠', 52000, []), shop: null, daysRemaining: 3 },
];
let trash = seedTrash();
// 마이페이지(JEC-25) 내 정보. '우사기'는 다른 회원이 쓰는 닉네임이다.
const seedMe = () => ({ nickname: '집어21', password: 'Jec23Fixture!' });
let me = seedMe();
const takenNicknames = ['우사기'];
let nextUpdatedOrder = 1;
let dropMutationReplies = false;
let failMutationStatusRead = false;
let failedStatusCardId = null;
let failedStatusReads = 0;
let summaryFailure = null;
let dropEditBeforeCommit = false;
let failEditStatusRead = false;
let failDetailId = null;
let failEditBoards = false;
let failBoardsOnce = false;
let failPurchasedOnce;
let removedBeforePurchase = false;
let purchasedBeforePurchase = false;
let expiredSession = false;
let expireSessionOnEdit = false;
let expireSessionOnPurchase = false;
let sessionErrorOnPurchasedPage = null;
let failReissueOnce = null;
let deleteBoardOnEdit = false;
let boardChoicesRefreshStatus = null;
let removeCardOnEdit = false;
let duplicateBoardOnCreate = false;
let delayOriginalReply = false;
let originalVisitStatus = null;
const purchased = () => cards.filter((card) => card.status === 'PURCHASED');
const inBoard = (boardId) =>
  cards.filter((card) => card.status === 'PLANNED' && card.boardLinks.has(boardId));
function recordVisit(card) {
  card.nextRediscoveryAt = new Date(Date.now() + rediscoveryInterval).toISOString();
  card.updatedOrder = nextUpdatedOrder++;
}

function removeSecondaryBoard() {
  boards = boards.filter(({ boardId }) => boardId !== 2);
  cards = cards.filter((card) => {
    card.boardLinks.delete(2);
    return card.boardLinks.size > 0 || card.status === 'PURCHASED';
  });
}
const dto = ({ boardLinks, updatedOrder: _updatedOrder, ...card }) => ({
  ...card,
  boards: boards.filter((board) => boardLinks.has(board.boardId)),
});
const summary = (items) => ({
  productCount: items.length,
  previewImages: items
    .slice(0, 3)
    .map(({ cardId, imageUrl, fallbackIcon }) => ({ cardId, imageUrl, fallbackIcon })),
});

function sorted(items, sort, boardId) {
  // Board products sort by membership creation; purchased products sort by card creation.
  const orderOf = (card) =>
    boardId === undefined ? Date.parse(card.createdAt) : card.boardLinks.get(boardId);
  return items.toSorted((a, b) => {
    const recentFirst = orderOf(b) - orderOf(a) || b.cardId - a.cardId;
    if (sort === 'PRICE_ASC' || sort === 'PRICE_DESC') {
      const tie = recentFirst;
      if (a.price === null || b.price === null) {
        return Number(a.price === null) - Number(b.price === null) || tie;
      }
      const price = sort === 'PRICE_ASC' ? a.price - b.price : b.price - a.price;
      return price || tie;
    }
    return sort === 'OLDEST' ? -recentFirst : recentFirst;
  });
}

async function readJson(req) {
  let body = '';
  for await (const chunk of req) body += chunk;
  return JSON.parse(body);
}

function pageOf(items, cursor) {
  const offset = Number(cursor ?? 0);
  if (!Number.isSafeInteger(offset) || offset < 0) return null;
  // Deliberately small pages make cursor behavior observable on either list.
  return {
    items: items.slice(offset, offset + 2).map(dto),
    nextCursor: offset + 2 < items.length ? String(offset + 2) : null,
  };
}

createServer(async (req, res) => {
  const { method } = req;
  const { pathname, searchParams } = new URL(req.url, 'http://127.0.0.1');
  const json = (status, body) => {
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(body));
    console.log(method, req.url, status);
  };
  const issueSession = () => {
    session = { access: randomUUID(), refresh: randomUUID() };
    res.setHeader('Set-Cookie', sessionCookie(session.refresh));
    return json(200, { accessToken: session.access });
  };
  const committed = (body, statusCardId = null) => {
    if (!dropMutationReplies) return json(200, body);
    if (failMutationStatusRead) {
      failedStatusCardId = statusCardId;
      // TanStack Query retries a transient GET once.
      failedStatusReads = 2;
    }
    console.log(method, pathname, 'committed; response dropped');
    res.destroy();
  };
  try {
    const imagePath = /^\/api\/_jec23\/images\/([0-9a-f]{6})\.svg$/.exec(pathname);
    if (method === 'GET' && imagePath) {
      res.writeHead(200, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'max-age=3600' });
      return res.end(imageSvg(imagePath[1]));
    }
    if (method === 'GET' && pathname === '/api/_jec23/ready') {
      return json(200, { fixture: 'jec23' });
    }
    if (method === 'POST' && pathname === '/_reset') {
      requireLogin = searchParams.get('auth') === 'email';
      session = null;
      boards = seedBoards();
      trash = seedTrash();
      me = seedMe();
      deleteBoardOnEdit = searchParams.get('deleteBoardOnEdit') === '1';
      boardChoicesRefreshStatus =
        searchParams.get('boardChoicesRefreshStatus') ??
        (searchParams.get('expireOnBoardChoicesRefresh') === '1' ? '401' : null);
      removeCardOnEdit = searchParams.get('removeCardOnEdit') === '1';
      duplicateBoardOnCreate = searchParams.get('duplicateBoardOnCreate') === '1';
      userTags = seedTags();
      cards = seed().filter(
        (card) => searchParams.get('emptyPurchased') !== '1' || card.status !== 'PURCHASED',
      );
      if (searchParams.get('shopLinkStates') === '1') {
        for (const card of cards) {
          if (card.cardId === 8 || card.cardId === 10) card.link.status = 'SOLD_OUT';
          if (card.cardId === 9 || card.cardId === 11) card.link.status = 'REMOVED';
        }
      }
      if (searchParams.get('unicodeProductText') === '1') {
        const card = cards.find(({ cardId }) => cardId === 8);
        card.productTitle = '\u00a0린넨 블라우스\u202f';
        card.memo = '\u2007첫 저장 메모\u00a0';
      }
      if (searchParams.get('invalidEditImageUrl') === '1') {
        cards.find(({ cardId }) => cardId === 8).imageUrl = retiredImageUrl;
      }
      if (searchParams.get('unsignedEditImage') === '1') {
        // The detail API can return a stored file ID without a signed URL.
        const card = cards.find(({ cardId }) => cardId === 8);
        card.imageFileId = 81;
        card.imageStatus = 'READY';
      }
      if (searchParams.get('mirrorWhileEditing') === '1') {
        const card = cards.find(({ cardId }) => cardId === 8);
        card.imageUrl = 'https://image.example.invalid/original-photo.png';
        card.imageStatus = 'PENDING';
      }
      delayOriginalReply = searchParams.get('delayOriginalReply') === '1';
      originalVisitStatus = searchParams.get('originalVisitStatus');
      if (delayOriginalReply) {
        const removed = cards.find((card) => card.cardId === 8);
        removed.link.status = 'REMOVED';
      }
      nextUpdatedOrder = 1;
      dropMutationReplies = searchParams.get('dropMutationReplies') === '1';
      failMutationStatusRead = searchParams.get('failMutationStatusRead') === '1';
      failedStatusCardId = null;
      summaryFailure = null;
      dropEditBeforeCommit = searchParams.get('dropEditBeforeCommit') === '1';
      failEditStatusRead = searchParams.get('failEditStatusRead') === '1';
      failDetailId = null;
      failEditBoards = searchParams.get('failEditBoards') === '1';
      failBoardsOnce = false;
      failPurchasedOnce = searchParams.get('failPurchasedOnce');
      removedBeforePurchase = searchParams.get('removedBeforePurchase') === '1';
      purchasedBeforePurchase = searchParams.get('purchasedBeforePurchase') === '1';
      expiredSession = searchParams.get('expiredSession') === '1';
      expireSessionOnEdit = searchParams.get('expireSessionOnEdit') === '1';
      expireSessionOnPurchase = searchParams.get('expireSessionOnPurchase') === '1';
      const reissue = searchParams.get('purchasedPageReissue');
      sessionErrorOnPurchasedPage = ['401', '403', '503'].includes(reissue) ? reissue : null;
      const entryReissue = searchParams.get('failReissueOnce');
      failReissueOnce = entryReissue === '1' ? '503' : entryReissue === '403' ? '403' : null;
      rediscoveryFailure = searchParams.get('rediscoveryFailure');
      rediscoveryFailures = Number(searchParams.get('rediscoveryFailures') ?? 1);
      if (searchParams.get('rediscovery') === '1') {
        // Only the rediscovery seed is due; the JEC-23 cards were visited recently.
        for (const card of cards) recordVisit(card);
        cards.push(...rediscoverySeed());
      }
      if (searchParams.get('rediscovery') === 'empty') {
        for (const card of cards) recordVisit(card);
      }
      if (sessionErrorOnPurchasedPage) {
        cards.push(product(12, '구매한 가방', 59000, [2], 'PURCHASED'));
      }
      return json(200, { ok: true });
    }
    if (requireLogin && method === 'POST' && pathname.startsWith('/api/v1/auth/')) {
      const cookieMode = req.headers['x-refresh-token-mode'] === 'cookie';
      const hasRefreshCookie = () =>
        !!session &&
        req.headers.cookie?.split(/;\s*/).includes(`${refreshCookie}=${session.refresh}`);
      const unauthorized = () => json(401, { code: 'UNAUTHORIZED' });
      if (pathname === '/api/v1/auth/email/login') {
        const { email, password } = (await readJson(req)) ?? {};
        if (!cookieMode || email !== 'jec23@example.test' || password !== 'Jec23Fixture!') {
          return unauthorized();
        }
        expiredSession = false;
        return issueSession();
      }
      if (pathname === '/api/v1/auth/logout') {
        if (cookieMode) {
          if (hasRefreshCookie()) session = null;
          res.setHeader('Set-Cookie', sessionCookie(null));
        }
        res.writeHead(204, { 'Cache-Control': 'no-store' }).end();
        console.log(method, pathname, 204);
        return;
      }
      if (pathname === '/api/v1/auth/reissue' && (!cookieMode || !hasRefreshCookie())) {
        return unauthorized();
      }
    }
    if (!expiredSession && method === 'POST' && pathname === '/api/v1/auth/reissue') {
      if (failReissueOnce) {
        const status = Number(failReissueOnce);
        failReissueOnce = null;
        return json(status, { code: status === 403 ? 'FORBIDDEN' : 'TEMPORARY_FAILURE' });
      }
      return requireLogin ? issueSession() : json(200, { accessToken: autoToken });
    }
    const accessToken = requireLogin ? session?.access : autoToken;
    if (expiredSession || !accessToken || req.headers.authorization !== `Bearer ${accessToken}`)
      return json(401, { code: 'UNAUTHORIZED' });
    // Fixture introspection, not a contract for the future rediscovery API.
    if (method === 'GET' && pathname === '/_state') {
      const at = searchParams.get('at') ?? new Date().toISOString();
      const timestamp = Date.parse(at);
      if (!Number.isFinite(timestamp)) return json(400, { code: 'INVALID_TIME' });
      return json(200, {
        eligibleCardIds: cards
          .filter(
            (card) =>
              card.status === 'PLANNED' &&
              !['REMOVED', 'SOLD_OUT'].includes(card.link.status) &&
              Date.parse(card.nextRediscoveryAt) <= timestamp,
          )
          .map(({ cardId }) => cardId),
      });
    }
    if (method === 'GET' && pathname === '/api/v1/home') {
      const recentLimit = Number(searchParams.get('recentLimit') ?? 10);
      return json(200, {
        rediscoveryCount: cards.filter((card) => isRediscoverable(card)).length,
        boards: [],
        recentProducts: cards
          .filter((card) => card.status === 'PLANNED')
          .slice(-recentLimit)
          .map(dto),
      });
    }
    if (method === 'GET' && pathname === '/api/v1/rediscovery/cards') {
      if (failRediscovery('cards')) {
        return json(503, { code: 'TEMPORARY_FAILURE' });
      }
      const due = cards.filter((card) => isRediscoverable(card)).map(rediscoveryDto);
      return json(200, { totalCount: due.length, cards: due });
    }
    const rediscoveryAction = /^\/api\/v1\/rediscovery\/cards\/(\d+)\/actions$/.exec(pathname);
    if (method === 'POST' && rediscoveryAction) {
      const { action } = await readJson(req);
      const card = cards.find(({ cardId }) => cardId === Number(rediscoveryAction[1]));
      if (!card) return json(404, { code: 'PRODUCT_CARD_NOT_FOUND' });
      if (!['KEEP', 'PURCHASE', 'DELETE'].includes(action))
        return json(400, { code: 'INVALID_REQUEST' });
      if (failRediscovery('action')) {
        return json(503, { code: 'TEMPORARY_FAILURE' });
      }
      if (card.status !== 'PLANNED') {
        return json(409, { code: 'ALREADY_PROCESSED', detail: '이미 정리된 상품이에요' });
      }
      let nextRediscoveryDays = null;
      if (action === 'KEEP') {
        nextRediscoveryDays = card.rediscoveryStage === 0 ? 30 : 90;
        card.rediscoveryStage = card.rediscoveryStage === 0 ? 1 : 2;
        card.nextRediscoveryAt = new Date(
          Date.now() + nextRediscoveryDays * 86_400_000,
        ).toISOString();
      } else {
        card.status = action === 'PURCHASE' ? 'PURCHASED' : 'DELETED';
      }
      card.updatedOrder = nextUpdatedOrder++;
      return json(200, {
        cardId: card.cardId,
        action,
        affectedBoardCount: card.boardLinks.size,
        nextRediscoveryDays,
      });
    }
    if (method === 'POST' && pathname === '/api/v1/rediscovery/report') {
      const { items } = await readJson(req);
      if (failRediscovery('report')) {
        return json(503, { code: 'TEMPORARY_FAILURE' });
      }
      const ids = items.map(({ cardId }) => cardId);
      if (new Set(ids).size !== ids.length) return json(400, { code: 'DUPLICATE_CARD' });
      const body = { totalProcessedCount: 0 };
      for (const action of ['KEEP', 'PURCHASE', 'DELETE']) {
        const key = action.toLowerCase();
        const picked = items.filter((item) => item.action === action);
        const prices = picked.map(({ cardId }) => cards.find((card) => card.cardId === cardId));
        if (prices.some((card) => !card)) return json(404, { code: 'PRODUCT_CARD_NOT_FOUND' });
        body[`${key}Count`] = picked.length;
        body.totalProcessedCount += picked.length;
        if (action === 'DELETE') {
          body.deleteTotalPrice = prices.reduce((sum, card) => sum + (card.price ?? 0), 0);
        }
      }
      return json(200, body);
    }
    if (method === 'POST' && pathname === '/api/v1/boards') {
      const { name: rawName } = await readJson(req);
      const name = typeof rawName === 'string' ? rawName.trim() : '';
      if (!name || [...name].length > 10) return json(400, { code: 'INVALID_BOARD_NAME' });
      if (boards.some((board) => board.name === name))
        return json(409, { code: 'DUPLICATE_BOARD_NAME' });
      const boardId = Math.max(...boards.map((board) => board.boardId)) + 1;
      const board = { boardId, name };
      boards = [board, ...boards];
      if (duplicateBoardOnCreate) {
        // A board with the submitted name was created elsewhere after loading choices.
        duplicateBoardOnCreate = false;
        return json(409, { code: 'DUPLICATE_BOARD_NAME' });
      }
      return json(201, { ...board, productCount: 0, createdAt, modifiable: true });
    }
    if (method === 'GET' && pathname === '/api/v1/boards') {
      if (failBoardsOnce) {
        failBoardsOnce = false;
        return json(503, { code: 'TEMPORARY_FAILURE' });
      }
      const purchasedSummary = summary(sorted(purchased(), 'RECENT'));
      const failure = summaryFailure;
      summaryFailure = null;
      if (failure === '401') {
        expiredSession = true;
        return json(401, { code: 'UNAUTHORIZED' });
      }
      if (failure === '403') return json(403, { code: 'FORBIDDEN' });
      if (failure === 'malformed') purchasedSummary.previewImages = null;
      return json(200, {
        boards: boards.map((board) => ({
          ...board,
          ...summary(sorted(inBoard(board.boardId), 'RECENT', board.boardId)),
          createdAt,
          modifiable: board.boardId !== 1,
        })),
        purchasedSummary,
      });
    }
    if (method === 'GET' && pathname === '/api/v1/users/me') {
      return json(200, {
        userId: 1,
        nickname: me.nickname,
        email: 'ject6team@gmail.com',
        authProvider: 'EMAIL',
        hasPassword: true,
        agreements: { termsOfService: true, privacyPolicy: true, marketing: false },
      });
    }
    if (method === 'GET' && pathname === '/api/v1/users/nickname/availability') {
      const nickname = searchParams.get('nickname') ?? '';
      return json(200, {
        available: nickname !== me.nickname && !takenNicknames.includes(nickname),
      });
    }
    if (method === 'PATCH' && pathname === '/api/v1/users/me/nickname') {
      const { nickname } = (await readJson(req)) ?? {};
      if (!/^[가-힣a-zA-Z0-9]{2,10}$/.test(nickname ?? ''))
        return json(400, { code: 'INVALID_NICKNAME' });
      if (takenNicknames.includes(nickname)) return json(409, { code: 'DUPLICATE_NICKNAME' });
      me.nickname = nickname;
      return json(200, { nickname });
    }
    if (method === 'PATCH' && pathname === '/api/v1/users/me/password') {
      const { currentPassword, newPassword } = (await readJson(req)) ?? {};
      if (currentPassword !== me.password)
        return json(400, {
          code: 'CURRENT_PASSWORD_MISMATCH',
          detail: '현재 비밀번호가 일치하지 않습니다.',
        });
      if (newPassword === me.password) return json(400, { code: 'SAME_AS_CURRENT_PASSWORD' });
      me.password = newPassword;
      res.writeHead(204, { 'Cache-Control': 'no-store' }).end();
      console.log(method, pathname, 204);
      return;
    }
    if (method === 'DELETE' && pathname === '/api/v1/users/me') {
      const { reason, reasonDetail } = (await readJson(req)) ?? {};
      if (!reason || (reason === 'OTHER' && !reasonDetail?.trim()))
        return json(400, { code: 'INVALID_REQUEST' });
      // 계정이 지워지면 기존 토큰은 모두 401 이다.
      expiredSession = true;
      session = null;
      res.writeHead(204, { 'Cache-Control': 'no-store' }).end();
      console.log(method, pathname, 204);
      return;
    }
    if (method === 'GET' && pathname === '/api/v1/trash/products') {
      return json(200, {
        items: trash.map(({ cardId, shop, productTitle, price, imageUrl, daysRemaining }) => ({
          cardId,
          shop,
          productTitle,
          price,
          imageUrl,
          daysRemaining,
        })),
      });
    }
    if (method === 'DELETE' && pathname === '/api/v1/trash/products') {
      const { productIds } = (await readJson(req)) ?? {};
      if (!Array.isArray(productIds) || productIds.length === 0)
        return json(400, { code: 'INVALID_PRODUCT_CARD_INPUT' });
      if (!productIds.every((id) => trash.some((card) => card.cardId === id)))
        return json(404, {
          code: 'PRODUCT_CARD_NOT_FOUND',
          detail: '상품 카드를 찾을 수 없습니다.',
        });
      trash = trash.filter((card) => !productIds.includes(card.cardId));
      res.writeHead(204, { 'Cache-Control': 'no-store' }).end();
      console.log(method, pathname, 204);
      return;
    }
    const trashPath = /^\/api\/v1\/trash\/products\/(\d+)\/(restore-boards|restore)$/.exec(
      pathname,
    );
    if (trashPath) {
      const card = trash.find(({ cardId }) => cardId === Number(trashPath[1]));
      if (!card)
        return json(404, {
          code: 'PRODUCT_CARD_NOT_FOUND',
          detail: '상품 카드를 찾을 수 없습니다.',
        });
      if (method === 'GET' && trashPath[2] === 'restore-boards') {
        return json(200, { boards: boards.map(({ boardId, name }) => ({ boardId, name })) });
      }
      if (method === 'POST' && trashPath[2] === 'restore') {
        const { targetBoardIds } = (await readJson(req)) ?? {};
        if (!Array.isArray(targetBoardIds) || targetBoardIds.length === 0)
          return json(400, { code: 'INVALID_PRODUCT_CARD_INPUT' });
        if (!targetBoardIds.every((id) => boards.some((board) => board.boardId === id)))
          return json(404, { code: 'BOARD_NOT_FOUND', detail: '보드를 찾을 수 없습니다.' });
        trash = trash.filter((item) => item !== card);
        const { daysRemaining: _, ...restored } = card;
        // 복구는 보드 연결을 새로 만든다. 최근순 맨 위에 오게 새 순번을 준다.
        const order = nextUpdatedOrder++;
        cards.push({
          ...restored,
          updatedOrder: order,
          boardLinks: new Map(targetBoardIds.map((id) => [id, order])),
        });
        res.writeHead(204, { 'Cache-Control': 'no-store' }).end();
        console.log(method, pathname, 204);
        return;
      }
    }
    if (method === 'GET' && pathname === '/api/v1/products/purchased') {
      const cursor = searchParams.get('cursor');
      if (cursor && sessionErrorOnPurchasedPage) {
        expiredSession = sessionErrorOnPurchasedPage === '401';
        failReissueOnce = expiredSession ? null : sessionErrorOnPurchasedPage;
        sessionErrorOnPurchasedPage = null;
        return json(401, { code: 'UNAUTHORIZED' });
      }
      if (failPurchasedOnce === (cursor ? 'next' : 'first')) {
        failPurchasedOnce = null;
        return json(503, { code: 'TEMPORARY_FAILURE' });
      }
      const ordered = sorted(purchased(), searchParams.get('sort'));
      const page = pageOf(ordered, cursor);
      if (!page) return json(400, { code: 'INVALID_REQUEST' });
      return json(200, {
        ...page,
        totalCount: ordered.length,
        hasNext: page.nextCursor !== null,
        items: page.items.map(
          ({
            cardId,
            productUrl,
            shop,
            productTitle,
            price,
            imageUrl,
            imageFileUrl,
            fallbackIcon,
            tags,
            createdAt,
          }) => ({
            cardId,
            productUrl,
            shop,
            productTitle,
            price,
            imageUrl: imageFileUrl ?? imageUrl,
            fallbackIcon,
            tag:
              tags.toSorted(
                (a, b) => Number(b.isDefault) - Number(a.isDefault) || a.tagId - b.tagId,
              )[0] ?? null,
            createdAt,
          }),
        ),
      });
    }
    if (method === 'GET' && pathname === '/api/v1/tags') return json(200, { tags: userTags });
    if (method === 'POST' && pathname === '/api/v1/products/url-check') {
      const { url } = await readJson(req);
      return json(200, {
        canonicalUrl: url,
        shop: null,
        supported: false,
        existingCardId: cards.find(({ productUrl }) => productUrl === url)?.cardId ?? null,
      });
    }
    if (method === 'POST' && pathname === '/api/v1/products') {
      const { productUrl, productTitle, price, boardIds, fallbackIcon, memo, tags } =
        await readJson(req);
      if (
        !boardIds?.length ||
        !boardIds.every((id) => boards.some((board) => board.boardId === id))
      ) {
        return json(400, { code: 'INVALID_BOARD_SELECTION' });
      }
      const cardId =
        Math.max(...cards.map((card) => card.cardId), ...trash.map((card) => card.cardId)) + 1;
      const card = product(cardId, productTitle, price, boardIds);
      Object.assign(card, {
        productUrl,
        fallbackIcon,
        memo,
        createdAt: new Date().toISOString(),
        boardLinks: new Map(boardIds.map((id) => [id, nextUpdatedOrder])),
        tags: tags.map(resolveTag),
      });
      nextUpdatedOrder += 1;
      cards.push(card);
      return json(201, { cardId, status: card.status, boardIds });
    }
    const boardPath = /^\/api\/v1\/boards\/(\d+)\/products$/.exec(pathname);
    if (boardPath) {
      const board = boards.find(({ boardId }) => boardId === Number(boardPath[1]));
      if (!board) return json(404, { code: 'BOARD_NOT_FOUND' });
      const cardsOnBoard = inBoard(board.boardId);
      if (method === 'GET') {
        const cursor = searchParams.get('cursor');
        const page = pageOf(sorted(cardsOnBoard, searchParams.get('sort'), board.boardId), cursor);
        if (!page) return json(400, { code: 'INVALID_REQUEST' });
        return json(200, {
          ...board,
          ...page,
          productCount: cardsOnBoard.length,
          hasNext: page.nextCursor !== null,
        });
      }
      return json(404, { code: 'NOT_FOUND' });
    }
    const productPath = /^\/api\/v1\/products\/(\d+)(?:\/(purchase|open-original))?$/.exec(
      pathname,
    );
    if (
      method === 'GET' &&
      productPath &&
      !productPath[2] &&
      Number(productPath[1]) === failedStatusCardId
    ) {
      if (--failedStatusReads === 0) failedStatusCardId = null;
      return json(503, { code: 'TEMPORARY_FAILURE' });
    }
    const card = productPath && cards.find(({ cardId }) => cardId === Number(productPath[1]));
    if (!card) return json(404, { code: productPath ? 'PRODUCT_CARD_NOT_FOUND' : 'NOT_FOUND' });
    if (method === 'GET' && !productPath[2]) {
      if (failDetailId === card.cardId) {
        failDetailId = null;
        return json(404, {});
      }
      if (failEditBoards && card.cardId === 8) {
        failEditBoards = false;
        failBoardsOnce = true;
      }
      recordVisit(card);
      return json(200, dto(card));
    }
    if (method === 'DELETE' && !productPath[2]) {
      cards = cards.filter((item) => item !== card);
      trash.unshift({ ...card, daysRemaining: 30 });
      res.writeHead(204).end();
      console.log(method, req.url, 204);
      return;
    }
    if (method === 'PATCH' && !productPath[2]) {
      const body = await readJson(req);
      if (expireSessionOnEdit) {
        expiredSession = true;
        return json(401, { code: 'UNAUTHORIZED' });
      }
      const { productTitle, price, memo, tags, boardIds, imageUrl, imageFileId, fallbackIcon } =
        body;
      if (removeCardOnEdit) {
        removeCardOnEdit = false;
        cards = cards.filter((item) => item !== card);
        return json(404, { code: 'PRODUCT_CARD_NOT_FOUND' });
      }
      if (deleteBoardOnEdit) {
        deleteBoardOnEdit = false;
        // Simulate removing another board after the edit form loaded its choices.
        removeSecondaryBoard();
        if (!cards.includes(card)) return json(404, { code: 'PRODUCT_CARD_NOT_FOUND' });
      }
      if (
        !productTitle ||
        !Number.isSafeInteger(price) ||
        price < 0 ||
        !tags?.length ||
        !Array.isArray(boardIds) ||
        !boardIds.length
      ) {
        return json(400, { code: 'INVALID_REQUEST' });
      }
      if (imageUrl === retiredImageUrl) return json(400, { code: 'INVALID_PRODUCT_IMAGE_URL' });
      if (boardIds.some((id) => !boards.some((board) => board.boardId === id))) {
        summaryFailure = boardChoicesRefreshStatus;
        return json(404, { code: 'BOARD_NOT_FOUND' });
      }
      const finishMirror = () => {
        if (card.imageStatus === 'PENDING' && card.imageUrl) {
          card.imageFileId = 81;
          card.imageStatus = 'READY';
        }
      };
      if (dropEditBeforeCommit) {
        dropEditBeforeCommit = false;
        if (failEditStatusRead) failDetailId = card.cardId;
        finishMirror();
        console.log(method, pathname, 'not committed; response dropped');
        res.destroy();
        return;
      }
      const updatedOrder = nextUpdatedOrder++;
      Object.assign(card, {
        updatedOrder,
        productTitle,
        price,
        memo,
        boardLinks: new Map(boardIds.map((id) => [id, card.boardLinks.get(id) ?? updatedOrder])),
        imageUrl,
        imageFileId,
        imageStatus:
          imageUrl === card.imageUrl && imageFileId === card.imageFileId
            ? card.imageStatus
            : 'NONE',
        fallbackIcon,
        tags: tags.map(resolveTag),
      });
      finishMirror();
      return committed(dto(card));
    }
    if (method === 'POST' && productPath[2] === 'purchase') {
      if (expireSessionOnPurchase) {
        expireSessionOnPurchase = false;
        expiredSession = true;
        return json(401, { code: 'UNAUTHORIZED' });
      }
      if (removedBeforePurchase) {
        // Simulates deletion elsewhere, between loading detail and confirming purchase.
        removedBeforePurchase = false;
        cards = cards.filter((item) => item !== card);
        return json(404, { code: 'PRODUCT_CARD_NOT_FOUND' });
      }
      if (purchasedBeforePurchase && card.status === 'PLANNED') {
        // Another client confirmed between detail load and this confirmation.
        purchasedBeforePurchase = false;
        card.status = 'PURCHASED';
        card.updatedOrder = nextUpdatedOrder++;
        card.boardLinks.clear();
      }
      const affectedBoardCount = card.boardLinks.size;
      card.status = 'PURCHASED';
      card.boardLinks.clear();
      return committed(
        { cardId: card.cardId, status: card.status, affectedBoardCount },
        card.cardId,
      );
    }
    if (method === 'POST' && productPath[2] === 'open-original') {
      if (originalVisitStatus === '401') {
        expiredSession = true;
        return json(401, { code: 'UNAUTHORIZED' });
      }
      if (originalVisitStatus === 'unclassified-404') return json(404, {});
      if (originalVisitStatus === '404') {
        // The card disappeared after the caller loaded it.
        cards = cards.filter((item) => item !== card);
        return json(404, { code: 'PRODUCT_CARD_NOT_FOUND' });
      }
      recordVisit(card);
      if (delayOriginalReply) await new Promise((resolve) => setTimeout(resolve, 6_000));
      return json(200, { cardId: card.cardId, productUrl: card.productUrl });
    }
    return json(404, { code: 'NOT_FOUND' });
  } catch {
    return json(400, { code: 'INVALID_REQUEST' });
  }
}).listen(Number(process.env.JEC23_FIXTURE_PORT ?? 3011), '127.0.0.1', function () {
  console.log(`JEC-23 fixture: http://127.0.0.1:${this.address().port}`);
});
