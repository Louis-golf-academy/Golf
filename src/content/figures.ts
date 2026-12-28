// Hình vẽ lại cho dễ nhìn trên điện thoại, thay hình cùng tên trong giáo trình. Vị trí bóng và độ rộng chân đo từ hình gốc.
// Khi nhập bản Word mới mà số thứ tự hình thay đổi thì sửa lại tên ở cột trái.
const ar = 1800 / 820;
export const redrawn: Record<string, { src: number; ar: number }> = {
  'image6.png': { src: require('../../assets/lessons/stance6.webp'), ar },
  'image18.png': { src: require('../../assets/lessons/stance18.webp'), ar },
  'image20.png': { src: require('../../assets/lessons/stance20.webp'), ar },
  'image21.png': { src: require('../../assets/lessons/stance21.webp'), ar },
  'image22.png': { src: require('../../assets/lessons/stance22.webp'), ar },
  'image25.png': { src: require('../../assets/lessons/stance25.webp'), ar },
  'image29.png': { src: require('../../assets/lessons/stance29.webp'), ar },
  'image32.png': { src: require('../../assets/lessons/stance32.webp'), ar },
};
