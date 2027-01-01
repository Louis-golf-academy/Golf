import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { Btn, LoadPage, ui } from '../components/social/ui';
import { loadOffer } from '../lib/billing';
import type { Seller } from '../lib/billingRules.ts';
import { useLoad } from '../lib/social';
import { tr } from '../i18n/core.ts';
import { useLang } from '../i18n/useLang';

/** Chính sách mua gói, theo Phụ lục E của FRD Go Live V3. Thông tin người bán nhập ở trang quản trị.
    Sửa nội dung thì tăng "phiên bản điều khoản" ở trang quản trị, vì mỗi đơn lưu phiên bản người mua đã đồng ý */
export default function Policy() {
  useLang();
  const offer = useLoad(loadOffer);
  return <LoadPage from={offer}>{(o) => <Body seller={o.seller} version={o.terms} days={o.trial.days} />}</LoadPage>;
}

function Body({ seller: s, version, days }: { seller: Seller; version: string; days: number }) {
  const parts: [string, string[]][] = [
    [tr('Giá và xác nhận'), [
      tr('Trước khi trả tiền, bạn thấy gói, thời hạn, giá niêm yết, ưu đãi và tổng tiền.'),
      tr('Premium chỉ mở sau khi cổng thanh toán báo đã nhận đủ tiền. Biên nhận nằm ở Tài khoản, mục Gói của tôi.'),
      tr('Gói trả bằng đô la Mỹ do Polar bán và thu tiền. Polar gửi hóa đơn, và thu thuế theo nước của bạn nếu có.'),
    ]],
    [tr('Thời hạn'), [
      tr('Mỗi lần mua là một kỳ, trả một lần và không tự gia hạn.'),
      tr('Mua khi gói cũ còn hạn thì kỳ mới nối tiếp vào sau.'),
      tr('Hết hạn thì tài khoản về Free. Kết quả học, tập và chơi của bạn vẫn còn.'),
    ]],
    [tr('Dùng thử'), [tr('Khi có chương trình dùng thử, mỗi tài khoản đã xác minh được dùng thử một lần trong {0} ngày. Không cần thẻ và không tự thu tiền.', days)]],
    [tr('Ưu đãi'), [tr('Điều kiện và ngày kết thúc hiện cạnh giá. Các ưu đãi không cộng dồn, app tự chọn mức có lợi nhất cho bạn.')]],
    [tr('Hủy và hoàn tiền'), [
      tr('Đơn chưa trả tiền thì bạn tự hủy được.'),
      tr('Trả trùng, trả tiền rồi mà chưa mở được Premium, hoặc dịch vụ lỗi: gửi mã đơn và lý do cho chúng tôi để được xử lý.'),
      tr('Khi hoàn tiền, phần thời hạn chưa dùng của đơn đó bị trừ đi.'),
      tr('Chính sách này không làm giảm quyền của bạn theo luật bảo vệ người tiêu dùng.'),
    ]],
  ];
  return (
    <>
      <View style={ui.card}>
        <Text style={ui.head}>{tr('Người bán')}</Text>
        {s.name ? (
          [s.name, s.address, s.tax && tr('Mã số thuế hoặc đăng ký kinh doanh: {0}', s.tax), s.email && tr('Email: {0}', s.email), s.phone && tr('Điện thoại: {0}', s.phone), s.refund && tr('Trả lời yêu cầu hoàn tiền: {0}', s.refund)].filter(Boolean).map((t) => <Text key={t} style={ui.text} selectable>{t}</Text>)
        ) : (
          <Text style={ui.text}>{tr('Premium chưa mở bán. Thông tin người bán sẽ hiện ở đây trước khi mở bán.')}</Text>
        )}
      </View>
      {parts.map(([title, lines]) => (
        <View key={title} style={ui.card}>
          <Text style={ui.head} accessibilityRole="header">{title}</Text>
          {lines.map((t) => <Text key={t} style={ui.text}>{t}</Text>)}
        </View>
      ))}
      <Text style={ui.muted}>{tr('Phiên bản điều khoản: {0}', version)}</Text>
      {router.canGoBack() && <Btn quiet text={tr('Quay lại')} onPress={() => router.back()} />}
    </>
  );
}
