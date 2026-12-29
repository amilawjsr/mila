/**
 * Expands compact catalog image references into verified HTTPS URLs
 * for Glomark (Oracle Cloud CDN), Cargills, SPAR (Shopify CDN), and Arpico.
 */
export function resolveProductImageUrl(
  imgRef: string | undefined,
  variant: 'thumb' | 'detail' = 'thumb'
): string | null {
  if (!imgRef) return null;

  if (imgRef.startsWith('g:')) {
    const file = imgRef.slice(2);
    const sizeFolder = variant === 'detail' ? '600-600' : '140-140';
    return `https://objectstorage.ap-mumbai-1.oraclecloud.com/n/softlogicbicloud/b/cdn/o/products/${sizeFolder}/${file}`;
  }

  if (imgRef.startsWith('c:')) {
    return `https://cargillsonline.com/VendorItems/MenuItems/${imgRef.slice(2)}`;
  }

  if (imgRef.startsWith('cr:')) {
    return `https://cargillsonline.com${imgRef.slice(3)}`;
  }

  if (imgRef.startsWith('s:')) {
    const rest = imgRef.slice(2);
    const width = variant === 'detail' ? 600 : 320;
    const sep = rest.includes('?') ? '&' : '?';
    return `https://cdn.shopify.com/s/files/1/0703/5574/6981/${rest}${sep}width=${width}`;
  }

  if (imgRef.startsWith('a:')) {
    return `https://myarpico.com/image/${imgRef.slice(2)}`;
  }

  if (imgRef.startsWith('http://') || imgRef.startsWith('https://')) {
    return imgRef;
  }

  return null;
}

export type ProductVisualKind =
  | 'dairy'
  | 'produce'
  | 'grain'
  | 'oil'
  | 'protein'
  | 'bakery'
  | 'drink'
  | 'household'
  | 'grocery';

export function inferProductVisualKind(title: string): ProductVisualKind {
  const t = title.toLowerCase();
  if (/milk|yoghurt|yogurt|curd|butter|cheese|ice cream|margarine|dairy|cream/.test(t)) {
    return 'dairy';
  }
  if (/garlic|onion|potato|carrot|tomato|bean|cabbage|chilli|coconut|lime|ginger|banana|apple|orange|mango|papaya|vegetable|fruit/.test(t)) {
    return 'produce';
  }
  if (/rice|nadu|samba|kekulu|basmati|dhal|lentil|flour|oat|noodle|pasta|gram|chickpea|samaposha/.test(t)) {
    return 'grain';
  }
  if (/oil|sauce|ketchup|mayo|jam|honey|vinegar|curry|pepper|turmeric|salt|sugar|spice/.test(t)) {
    return 'oil';
  }
  if (/egg|chicken|sausage|fish|mackerel|tuna|sprat|prawn|beef|pork|meat/.test(t)) {
    return 'protein';
  }
  if (/bread|biscuit|cracker|cake|chocolate|chip|snack|peanut|cashew|wafer/.test(t)) {
    return 'bakery';
  }
  if (/water|juice|cola|beer|soda|cordial|tea|coffee|milo|nestomalt|drink/.test(t)) {
    return 'drink';
  }
  if (/soap|wash|detergent|dish|toothpaste|shampoo|tissue|toilet|diaper|cleaner|bleach|mosquito|sanitary/.test(t)) {
    return 'household';
  }
  return 'grocery';
}
