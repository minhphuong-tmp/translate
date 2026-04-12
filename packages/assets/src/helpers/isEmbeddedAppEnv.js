/**
 * Kiểm tra xem biến môi trường IS_EMBEDDED_APP có định nghĩa Vite build là Embedded app hay Standalone không.
 * Xử lý cả chuỗi 'yes' lẫn boolean true do cấu hình khác biệt của Vitejs Plugin.
 * @type {boolean}
 */
const isEmbeddedAppEnv =
  process.env.IS_EMBEDDED_APP === 'yes' || process.env.IS_EMBEDDED_APP === true;

export default isEmbeddedAppEnv;
