export function failLoad(message) {
  const p = document.createElement('p');
  p.className = 'notice';
  p.setAttribute('role', 'status');
  p.textContent = message;
  document.body.append(p);
}
