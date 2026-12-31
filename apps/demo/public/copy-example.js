for (const button of document.querySelectorAll('.code button')) {
  button.hidden = false;
  button.addEventListener('click', async () => {
    const code = button.nextElementSibling.querySelector('code');
    const status = document.querySelector('[role=status]');
    try {
      await navigator.clipboard.writeText(code.textContent);
      status.textContent = 'Copied';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      status.textContent = 'Text selected. Use Copy on your device.';
    }
  });
}
