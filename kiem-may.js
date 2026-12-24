// Chạy trước app, viết bằng cú pháp cũ: máy quá cũ thì gói chính không đọc nổi, chỉ còn tệp này báo được cho ba mẹ.
(function () {
  var du = true;
  try {
    new RegExp('(?<=a)b');
    du = 'noModule' in document.createElement('script') && !!Array.prototype.findLast && 'roundRect' in CanvasRenderingContext2D.prototype;
  } catch (e) {
    du = false;
  }
  if (du) return;
  document.addEventListener('DOMContentLoaded', function () {
    var o = document.createElement('div');
    o.className = 'may-cu';
    var dong = ['iPhone này cần cập nhật', 'Ba mẹ ơi, Blueroot Toán cần iOS 18.4 trở lên.', 'Mở Cài đặt, chọn Cài đặt chung, rồi Cập nhật phần mềm. Xong thì mở lại trang này.'];
    for (var i = 0; i < dong.length; i++) {
      var p = document.createElement(i ? 'p' : 'h1');
      p.appendChild(document.createTextNode(dong[i]));
      o.appendChild(p);
    }
    var l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = './kiem-may.css';
    document.head.appendChild(l);
    document.body.appendChild(o);
  });
})();
