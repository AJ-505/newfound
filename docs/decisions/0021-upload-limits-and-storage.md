# 0021. Upload limits and file storage

- Status: decided
- Date: 2026-12-24

## Decision

Real creators upload files to Convex file storage:

- A picture or a cover picture is up to 8 MB.
- A song file is up to 15 MB.
- A film file is up to 20 MB.

The browser checks the size and type before upload. The server checks the stored file metadata again before it saves a work. A creator page has one kind of work that matches its profile: music pages upload songs, film pages upload films, and drawing, painting, photography and fashion pages upload pictures. Covers are optional for songs and films.

The browser makes a large picture smaller before upload. The longest side becomes 2,000 pixels and the file becomes WebP. A person can choose a picture of up to 50 MB, because the 8 MB limit applies to the file after that. Songs and films go up as they are. A creator page can hold 40 works, as [0024](0024-report-hide-and-remove.md) says.

On 24 December 2026 the Convex free plan includes 1 GB of file storage. The published next step is $0.033 for each extra GB each month. We use the free plan and no paid storage plan was bought. We will watch the stored total before inviting many creators.

## Why

Large files cost money and are slow on low-cost phones. These limits let a creator add real work without a long upload, and the free plan covers the first creators. Convex storage keeps the pictures, songs and films beside the records that point at them.

## Open questions

- When do we raise a limit or move files to another store?
- Do we compress songs and films on the server later?
