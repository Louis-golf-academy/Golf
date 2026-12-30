// Hình vẽ lại cho dễ nhìn trên điện thoại, thay hình cùng tên trong giáo trình.
// stance*: vị trí bóng và độ rộng chân đo từ hình gốc. fig*: người, bàn tay và đầu gậy dựng 3D, sơ đồ vẽ mới theo đúng nội dung hình gốc.
// Khi nhập bản Word mới mà số thứ tự hình thay đổi thì sửa lại tên ở cột trái.
// en: cùng hình đó với chữ tiếng Anh.
import { lang } from '../i18n/core.ts';
import { MOTION } from './motion';

const stance = 1800 / 820;
export const redrawn: Record<string, { src: number; en: number; ar: number }> = {
  'image1.png': { src: require('../../assets/lessons/fig1.webp'), en: require('../../assets/lessons/en/fig1.webp'), ar: 1800 / 1060 },
  'image2.png': { src: require('../../assets/lessons/fig2.webp'), en: require('../../assets/lessons/en/fig2.webp'), ar: 1800 / 1100 },
  'image3.png': { src: require('../../assets/lessons/fig3.webp'), en: require('../../assets/lessons/en/fig3.webp'), ar: 1800 / 1690 },
  'image4.png': { src: require('../../assets/lessons/fig4.webp'), en: require('../../assets/lessons/en/fig4.webp'), ar: 1800 / 1130 },
  'image5.png': { src: require('../../assets/lessons/fig5.webp'), en: require('../../assets/lessons/en/fig5.webp'), ar: 1800 / 1290 },
  'image6.png': { src: require('../../assets/lessons/stance6.webp'), en: require('../../assets/lessons/en/stance6.webp'), ar: stance },
  'image7.png': { src: require('../../assets/lessons/fig7.webp'), en: require('../../assets/lessons/en/fig7.webp'), ar: 1800 / 1000 },
  'image8.png': { src: require('../../assets/lessons/fig8.webp'), en: require('../../assets/lessons/en/fig8.webp'), ar: 1800 / 1420 },
  'image9.png': { src: require('../../assets/lessons/fig9.webp'), en: require('../../assets/lessons/en/fig9.webp'), ar: 1800 / 1110 },
  'image10.png': { src: require('../../assets/lessons/fig10.webp'), en: require('../../assets/lessons/en/fig10.webp'), ar: 1800 / 1960 },
  'image11.png': { src: require('../../assets/lessons/fig11.webp'), en: require('../../assets/lessons/en/fig11.webp'), ar: 1800 / 1130 },
  'image12.png': { src: require('../../assets/lessons/fig12.webp'), en: require('../../assets/lessons/en/fig12.webp'), ar: 1800 / 2130 },
  'image13.png': { src: require('../../assets/lessons/fig13.webp'), en: require('../../assets/lessons/en/fig13.webp'), ar: 1800 / 1400 },
  'image14.png': { src: require('../../assets/lessons/fig14.webp'), en: require('../../assets/lessons/en/fig14.webp'), ar: 1800 / 890 },
  'image15.png': { src: require('../../assets/lessons/fig15.webp'), en: require('../../assets/lessons/en/fig15.webp'), ar: 1800 / 900 },
  'image16.png': { src: require('../../assets/lessons/fig16.webp'), en: require('../../assets/lessons/en/fig16.webp'), ar: 1800 / 1790 },
  'image17.png': { src: require('../../assets/lessons/fig17.webp'), en: require('../../assets/lessons/en/fig17.webp'), ar: 1800 / 900 },
  'image18.png': { src: require('../../assets/lessons/stance18.webp'), en: require('../../assets/lessons/en/stance18.webp'), ar: stance },
  'image19.png': { src: require('../../assets/lessons/fig19.webp'), en: require('../../assets/lessons/en/fig19.webp'), ar: 1800 / 860 },
  'image20.png': { src: require('../../assets/lessons/stance20.webp'), en: require('../../assets/lessons/en/stance20.webp'), ar: stance },
  'image21.png': { src: require('../../assets/lessons/stance21.webp'), en: require('../../assets/lessons/en/stance21.webp'), ar: stance },
  'image22.png': { src: require('../../assets/lessons/stance22.webp'), en: require('../../assets/lessons/en/stance22.webp'), ar: stance },
  'image23.png': { src: require('../../assets/lessons/fig23.webp'), en: require('../../assets/lessons/en/fig23.webp'), ar: 1800 / 900 },
  'image24.png': { src: require('../../assets/lessons/fig24.webp'), en: require('../../assets/lessons/en/fig24.webp'), ar: 1800 / 900 },
  'image25.png': { src: require('../../assets/lessons/stance25.webp'), en: require('../../assets/lessons/en/stance25.webp'), ar: stance },
  'image26.png': { src: require('../../assets/lessons/fig26.webp'), en: require('../../assets/lessons/en/fig26.webp'), ar: 1800 / 1640 },
  'image27.png': { src: require('../../assets/lessons/fig27.webp'), en: require('../../assets/lessons/en/fig27.webp'), ar: 1800 / 1290 },
  'image28.png': { src: require('../../assets/lessons/fig28.webp'), en: require('../../assets/lessons/en/fig28.webp'), ar: 1800 / 1490 },
  'image29.png': { src: require('../../assets/lessons/stance29.webp'), en: require('../../assets/lessons/en/stance29.webp'), ar: stance },
  'image30.png': { src: require('../../assets/lessons/fig30.webp'), en: require('../../assets/lessons/en/fig30.webp'), ar: 1800 / 900 },
  'image31.png': { src: require('../../assets/lessons/fig31.webp'), en: require('../../assets/lessons/en/fig31.webp'), ar: 1800 / 1000 },
  'image32.png': { src: require('../../assets/lessons/stance32.webp'), en: require('../../assets/lessons/en/stance32.webp'), ar: stance },
  'image33.png': { src: require('../../assets/lessons/fig33.webp'), en: require('../../assets/lessons/en/fig33.webp'), ar: 1800 / 860 },
  'image34.png': { src: require('../../assets/lessons/fig34.webp'), en: require('../../assets/lessons/en/fig34.webp'), ar: 1800 / 900 },
  'image35.png': { src: require('../../assets/lessons/fig35.webp'), en: require('../../assets/lessons/en/fig35.webp'), ar: 1800 / 860 },
  'image36.png': { src: require('../../assets/lessons/fig36.webp'), en: require('../../assets/lessons/en/fig36.webp'), ar: 1800 / 1130 },
  'image37.png': { src: require('../../assets/lessons/fig37.webp'), en: require('../../assets/lessons/en/fig37.webp'), ar: 1800 / 1330 },
};

/** Hình trong bài theo ngôn ngữ đang dùng */
export const figureOf = (name: string): { src: number; ar: number } | undefined => {
  const f = MOTION[name] ?? redrawn[name];
  return f && { src: lang() === 'en' ? f.en : f.src, ar: f.ar };
};
