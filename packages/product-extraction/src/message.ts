import { canonicalProductExtractionURL, isAlternateProductURL, ruleHost } from './link';
import { z } from 'zod';
import {
  productMetadata,
  productStatus,
  type ProductMetadata,
  type ProductStatus,
  type Shops,
} from './schema';

export function productDocumentURL(value: string) {
  const url = new URL(value);
  url.hash = '';
  return url;
}

export type ProductMessageContext = {
  /** The message origin: Android reports the origin, iOS the frame URL. */
  origin: string;
  /** The committed page URL, or null to validate a candidate before navigation is reported. */
  pageURL: string | null;
  shops: Shops;
  /** The product the job expects. Defaults to the page itself. */
  requestedURL?: string | null;
};

export type ProductMessage<T> = { documentURL: string; value: T; complete: boolean };

/** Checks that a scanner message came from the requested product's own page. */
function readMessage<T extends { url: string }>(
  data: string,
  schema: z.ZodType<T>,
  { origin: sourceURL, pageURL, shops, requestedURL = pageURL }: ProductMessageContext,
) {
  if (data.length > 8_000) return null;
  try {
    const parsed = schema.safeParse(JSON.parse(data));
    if (!parsed.success) return null;
    // Before a navigation event this only validates a candidate for buffering, not for use.
    const productURL = canonicalProductExtractionURL(pageURL ?? parsed.data.url);
    const requestedProduct = requestedURL && canonicalProductExtractionURL(requestedURL);
    if (!productURL || (requestedProduct && requestedProduct !== productURL)) return null;
    const source = productDocumentURL(sourceURL);
    const payload = productDocumentURL(parsed.data.url);
    const page = pageURL === null ? payload : productDocumentURL(pageURL);
    // Android reports the origin; iOS reports the frame URL, which may omit the fragment.
    if (
      page.protocol !== 'https:' ||
      isAlternateProductURL(page.href) ||
      source.origin !== page.origin ||
      (source.href !== `${source.origin}/` && source.href !== page.href)
    )
      return null;
    if (payload.href !== page.href) return null;
    const host = ruleHost(page.hostname);
    const shop = shops.find(({ hosts }) => hosts.includes(host));
    if (!shop) return null;
    return { payload: parsed.data, documentURL: payload.href, productURL, shop };
  } catch {
    return null;
  }
}

export function readProductMessage(
  data: string,
  context: ProductMessageContext,
): ProductMessage<ProductMetadata> | null {
  const message = readMessage(data, productMetadata, context);
  if (!message) return null;
  const { payload, documentURL, productURL, shop } = message;
  const clientUpload = shop.imageStrategy === 'CLIENT_UPLOAD';
  const { imageURL } = payload;
  const image = imageURL && !clientUpload ? new URL(imageURL) : null;
  const allowed = image && !image.port && shop.imageHosts.includes(image.hostname);
  const value = { ...payload, url: productURL, imageURL: allowed ? imageURL : null };
  return {
    documentURL,
    value,
    complete: Boolean(value.name && value.price !== null && (value.imageURL || clientUpload)),
  };
}

const statusMessage = z.object({ url: productMetadata.shape.url, status: productStatus }).strict();

export function readProductStatusMessage(
  data: string,
  context: ProductMessageContext,
): ProductMessage<ProductStatus> | null {
  const message = readMessage(data, statusMessage, context);
  return (
    message && { documentURL: message.documentURL, value: message.payload.status, complete: true }
  );
}
