# Reach Convex only from the server, with a shared key

Convex functions are public to anyone who knows the deployment's address. The browser therefore talks only to our server functions, and those send a `SERVER_KEY` that every Convex function checks. We chose this over connecting from the browser because one shared screen does not need live updates, and a key in the browser would not be secret.

Players joining on their own devices would need live updates. That would mean letting the browser reach Convex for those parts, with functions that check what each caller may do.
