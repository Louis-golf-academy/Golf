export type Pt = { x: number; y: number };

export type Surface = 'tee' | 'fairway' | 'rough' | 'fringe' | 'green' | 'bunker' | 'trees' | 'water' | 'ob';

export type Tee = { label: string; color: string; at: Pt };

/**
 * Dữ liệu một hố, đơn vị yard: tee xanh ở gốc tọa độ, y tăng dần về phía green, x tăng sang phải.
 * Thêm hố mới chỉ cần thêm dữ liệu theo kiểu này, không phải sửa luật chơi.
 */
export type Hole = {
  id: string;
  name: string;
  /** Dòng giới thiệu ở màn hình chọn hố */
  about: string;
  par: number;
  /** Độ khó so với các hố khác của sân, 1 là khó nhất */
  index?: number;
  /** Các tee theo màu, từ xa tới gần */
  tees: Tee[];
  pin: Pt;
  /** Các điểm nên ngắm trên đường tới cờ, dùng khi hố uốn cong */
  path?: Pt[];
  /** Khung bản đồ */
  frame: { x0: number; y0: number; x1: number; y1: number };
  /** Khung phóng to quanh green */
  greenFrame: { x0: number; y0: number; x1: number; y1: number };
  /** Ranh giới sân; ra ngoài là OB */
  boundary: Pt[];
  /** Các vùng là đường cong khép kín đi qua những điểm này */
  fairway: Pt[][];
  fringe: Pt[][];
  green: Pt[][];
  bunkers: Pt[][];
  water: Pt[][];
  trees: Pt[][];
  /** Chỉ để vẽ, không ảnh hưởng luật chơi: đường xe điện, sân tập, và mật độ cây ngoài ranh giới (0 đến 1) */
  paths?: Pt[][];
  range?: Pt[];
  outsideTrees: number;
  /** Nhãn khoảng cách đặt cách cờ bao nhiêu yard về bên trái */
  labelsLeft: number;
  /** Độ cao theo khoảng cách từ tee (yard), nối thẳng giữa các mốc */
  elevation: { y: number; z: number }[];
  /** Độ dốc mặt green: hướng bóng bị kéo về, độ lớn là tỷ lệ dốc (0.02 = 2%) */
  greenSlope: Pt;
};

export type ClubGroup = 'driver' | 'wood' | 'hybrid' | 'long' | 'mid' | 'wedge' | 'putter';
export type Club = { id: string; name: string; group: ClubGroup; carry: number; spread: number; on: boolean };
export type Level = 'beginner' | 'b100' | 'b90' | 'b80';
export type Unit = 'yd' | 'm';

/** Gió thổi về hướng `to` (độ, 0 là về phía trên bản đồ, 90 là sang phải), tốc độ mph */
export type Wind = { speed: number; to: number };

export type ShotKind = 'full' | 'pitch' | 'chip' | 'putt';
/** aim: độ, cùng quy ước với gió. power: tầm đánh so với tối đa, 0 đến 1; cú đầy luôn là 1 */
export type Choice = { kind: ShotKind; club: string; power: number; aim: number };

export type Ball = Pt & { surface: Surface };

/** Nhật ký một cú, đủ tham số để tính lại đúng kết quả */
export type Shot = {
  from: Ball;
  choice: Choice;
  club: Club | null;
  level: Level;
  wind: Wind;
  seed: number;
  /** điểm thả thanh lực */
  release: number;
  end: Ball;
  holed: boolean;
  penalty: boolean;
  /** null khi chưa chấm xong */
  iq: number | null;
  loss: number | null;
};
