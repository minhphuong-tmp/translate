export function makeRequest(url, method = 'GET', data = null, options = {}) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();

    xhr.onreadystatechange = function () {
      if (xhr.readyState !== 4) return;

      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText));
        } catch (e) {
          resolve(xhr.responseText);
        }
      } else {
        reject(new Error(`Request failed: ${xhr.status} ${xhr.statusText}`));
      }
    };

    xhr.onerror = function () {
      reject(new Error('Network error'));
    };

    xhr.open(method, url, true);

    if (options.contentType) {
      xhr.setRequestHeader('Content-Type', options.contentType);
    }

    if (data && method !== 'GET') {
      const body = options.contentType?.includes('json') ? JSON.stringify(data) : data;
      xhr.send(body);
    } else {
      xhr.send();
    }
  });
}

export default makeRequest;
