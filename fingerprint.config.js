// Mã "native" của app: đổi thì điện thoại phải cài file APK mới, không đổi thì chỉ cần bản cập nhật tự động.
// Bỏ qua những thứ không nằm trong file APK, để sửa lệnh npm hay .gitignore không làm app cũ mất cập nhật.
module.exports = {
  sourceSkips: ['GitIgnore', 'PackageJsonScriptsAll', 'PackageJsonAndroidAndIosScriptsIfNotContainRun', 'EasJson', 'Easignore'],
};
