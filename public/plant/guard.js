// Sends anyone who opens this page directly back to the app, because the plant only works inside the app's frame.
if (window.parent === window) window.location.replace('/');
