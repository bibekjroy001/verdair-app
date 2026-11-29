// Shows a plain message on the page when the 3D scene cannot start.
export function failLoad(message) {
  const notice = document.createElement('p');
  notice.className = 'notice';
  notice.setAttribute('role', 'status');
  notice.textContent = message;
  document.body.append(notice);
}
