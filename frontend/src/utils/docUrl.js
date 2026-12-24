/**
 * Helpers for safely previewing uploaded documents (images & Cloudinary PDFs).
 *
 * Cloudinary free/default accounts block direct `.pdf` delivery (HTTP 401),
 * which causes "View" links to fail. Converting a Cloudinary `/image/upload/`
 * PDF URL via `f_jpg,pg_<n>,q_auto,w_1600` serves a crisp rendered image of
 * each page with HTTP 200 on every Cloudinary account.
 */

export const isPdfUrl = (url = "", fileName = "") =>
    /\.pdf(\?|$)/i.test(url) || /\.pdf$/i.test(fileName);

export const isCloudinaryImagePdf = (url = "", fileName = "") =>
    Boolean(
        url &&
        /res\.cloudinary\.com\/[^/]+\/image\/upload\//i.test(url) &&
        isPdfUrl(url, fileName)
    );

export const isCloudinaryRawPdf = (url = "", fileName = "") =>
    Boolean(
        url &&
        /res\.cloudinary\.com\/[^/]+\/raw\/upload\//i.test(url) &&
        isPdfUrl(url, fileName)
    );

/**
 * Returns an image URL suitable for `<img>` rendering.
 * For Cloudinary `/image/upload/...pdf` URLs, converts page `page` to JPG.
 */
export const getDocPreviewUrl = (url = "", fileName = "", page = 1) => {
    if (!url) return "";
    if (isCloudinaryImagePdf(url, fileName)) {
        const clean = url.replace(/\.pdf(\?.*)?$/i, ".jpg$1");
        return clean.replace(
            /\/image\/upload\/(?!f_jpg)/i,
            `/image/upload/f_jpg,pg_${Math.max(1, page)},q_auto,w_1600/`
        );
    }
    return url;
};

/**
 * Returns the safest URL to open in a new tab (falls back to JPG render for
 * Cloudinary image-uploaded PDFs so the browser never hits a 401 error).
 */
export const getSafeOpenUrl = (url = "", fileName = "") => {
    if (!url) return "";
    if (isCloudinaryImagePdf(url, fileName)) {
        return getDocPreviewUrl(url, fileName, 1);
    }
    if (isCloudinaryRawPdf(url, fileName)) {
        return `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(url)}`;
    }
    return url;
};
