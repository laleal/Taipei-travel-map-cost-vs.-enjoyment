// welcome.js: the first-use reminder and the Help dialog.

if (!CONFIG.geocode?.enabled) document.getElementById("welcome-geocode-note").hidden = true;

function openWelcome() {
  const dialog = document.getElementById("welcome-dialog");
  if (!dialog.open) dialog.showModal();
}

document.getElementById("welcome-dialog").addEventListener("close", () => {
  Store.markWelcomeSeen();
});

document.getElementById("welcome-add").addEventListener("click", () => {
  document.getElementById("welcome-dialog").close();
  openPlaceDialog(); // editor.js
});

document.getElementById("welcome-import").addEventListener("click", () => {
  document.getElementById("welcome-dialog").close();
  openImportDialog(); // import.js
});

document.getElementById("welcome-save").addEventListener("click", () => {
  document.getElementById("welcome-dialog").close();
  openSaveDialog(); // save.js
});
