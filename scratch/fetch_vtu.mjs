const fetchForm = async () => {
  const res = await fetch('https://results.vtu.ac.in/D25J26Ecbcs/index.php', {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36'
    }
  });
  const html = await res.text();
  const formMatch = html.match(/<form[\s\S]*?<\/form>/i);
  if (formMatch) {
    console.log("FORM HTML:");
    console.log(formMatch[0]);
  } else {
    console.log("Form not found. Full HTML:");
    console.log(html.substring(0, 1000));
  }
};
fetchForm();
